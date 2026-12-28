import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

/// مخزن التلاوة: ينزّل السور سورة سورة من المصدر الرسمي mp3quran.net
/// (واجهة v3) ويستأنف لو انقطع، ويتحقق من الحجم والبصمة، ويحفظها داخل التطبيق.
class AudioStore {
  /// المصدر الرسمي: mp3quran.net — واجهة v3، القارئ مشاري راشد العفاسي (id 123)،
  /// رواية حفص عن عاصم (moshaf 123)، خادم التلاوات cdn.mp3quran.net.
  static const String apiReciter =
      'https://mp3quran.net/api/v3/reciters?reciter=123&language=ar';
  static const int moshafId = 123;
  static const String sourceName = 'mp3quran.net';

  Directory? _dir;
  String? _server;
  final Map<int, String> state = <int, String>{}; // none | queued | downloading | done | error
  final Map<int, int> size = <int, int>{};
  final Map<int, String> sha = <int, String>{}; // بصمات مثبتة بعد أول تنزيل ناجح
  final Map<int, double> progress = <int, double>{};
  int totalBytes = 0;
  int doneBytes = 0;
  bool sourceReady = false;
  bool busy = false;
  bool paused = false;
  String? lastError;

  void Function(String json)? onState;
  final http.Client _client = http.Client();

  Future<Directory> _dirReady() async {
    if (_dir != null) return _dir!;
    final base = await getApplicationSupportDirectory();
    final d = Directory('${base.path}/audio');
    if (!await d.exists()) await d.create(recursive: true);
    _dir = d;
    return d;
  }

  File _file(Directory d, int n) => File('${d.path}/${n.toString().padLeft(3, '0')}.mp3');
  File _part(Directory d, int n) => File('${d.path}/${n.toString().padLeft(3, '0')}.part');
  File _hashes(Directory d) => File('${d.path}/hashes.json');
  File _sourceCache(Directory d) => File('${d.path}/source.json');

  Future<void> init() async {
    final d = await _dirReady();
    for (var n = 1; n <= 114; n++) {
      final f = _file(d, n);
      if (await f.exists()) {
        state[n] = 'done';
        size[n] = await f.length();
        doneBytes += size[n]!;
      } else {
        state[n] = 'none';
      }
    }
    try {
      final h = _hashes(d);
      if (await h.exists()) {
        final m = jsonDecode(await h.readAsString()) as Map<String, dynamic>;
        m.forEach((k, v) => sha[int.parse(k)] = v as String);
      }
    } catch (_) {}
    _push();
    unawaited(_resolveSource(d));
  }

  /// يجلب عنوان الخادم الرسمي من واجهة mp3quran v3 ويحفظه للتشغيل دون إنترنت.
  Future<void> _resolveSource(Directory d) async {
    try {
      final cache = _sourceCache(d);
      String body;
      if (await cache.exists()) {
        body = await cache.readAsString();
      } else {
        final r = await _client
            .get(Uri.parse(apiReciter), headers: {'Accept': 'application/json'})
            .timeout(const Duration(seconds: 25));
        if (r.statusCode != 200) throw Exception('HTTP ${r.statusCode}');
        body = r.body;
        await cache.writeAsString(body);
      }
      final data = jsonDecode(body) as Map<String, dynamic>;
      final reciters = data['reciters'] as List;
      final moshafs = (reciters.first as Map)['moshaf'] as List;
      final m = moshafs.firstWhere((x) => (x as Map)['id'] == moshafId,
          orElse: () => moshafs.first) as Map;
      var server = (m['server'] as String).trim();
      if (!server.endsWith('/')) server = '$server/';
      _server = server;
      sourceReady = true;
      lastError = null;
      _push();
    } catch (e) {
      lastError = 'تعذر الوصول إلى مصدر التلاوة: $e';
      _push();
    }
  }

  String _url(int n) => '${_server!}${n.toString().padLeft(3, '0')}.mp3';

  Future<bool> downloadOne(int n) async {
    if (state[n] == 'done') return true;
    final d = await _dirReady();
    if (_server == null) {
      await _resolveSource(d);
      if (_server == null) {
        state[n] = 'error';
        _push();
        return false;
      }
    }
    final target = _file(d, n);
    final part = _part(d, n);
    state[n] = 'downloading';
    progress[n] = 0;
    _push();
    for (var attempt = 0; attempt < 4; attempt++) {
      try {
        var start = await part.exists() ? await part.length() : 0;
        final req = http.Request('GET', Uri.parse(_url(n)));
        if (start > 0) req.headers['Range'] = 'bytes=$start-';
        final res = await _client.send(req).timeout(const Duration(seconds: 60));
        if (res.statusCode != 200 && res.statusCode != 206) {
          throw Exception('HTTP ${res.statusCode}');
        }
        if (res.statusCode == 200) start = 0;
        final total = res.contentLength ?? 0;
        final sink = part.openWrite(mode: start > 0 ? FileMode.append : FileMode.write);
        var got = start;
        var lastPush = DateTime.now();
        await for (final chunk in res.stream) {
          sink.add(chunk);
          got += chunk.length;
          if (total > 0) progress[n] = (got / total).clamp(0, 1);
          final now = DateTime.now();
          if (now.difference(lastPush).inMilliseconds > 250) {
            lastPush = now;
            _push();
          }
          if (paused) {
            await sink.flush();
            await sink.close();
            state[n] = 'queued';
            _push();
            return false;
          }
        }
        await sink.flush();
        await sink.close();
        final len = await part.length();
        if (total > 0 && len != total) throw Exception('حجم غير مطابق');
        final digest = (await sha256.bind(part.openRead()).first).toString();
        final pinned = sha[n];
        if (pinned != null && pinned != digest) {
          await part.delete();
          throw Exception('بصمة غير مطابقة');
        }
        // تثبيت البصمة عند أول تنزيل ناجح
        sha[n] = digest;
        try {
          final h = _hashes(d);
          await h.writeAsString(jsonEncode(sha.map((k, v) => MapEntry('$k', v))));
        } catch (_) {}
        if (await target.exists()) await target.delete();
        await part.rename(target.path);
        state[n] = 'done';
        progress[n] = 1;
        size[n] = len;
        doneBytes = state.entries
            .where((e) => e.value == 'done')
            .fold<int>(0, (a, e) => a + (size[e.key] ?? 0));
        lastError = null;
        _push();
        return true;
      } catch (e) {
        lastError = '$e';
        if (attempt == 3) {
          state[n] = 'error';
          _push();
          return false;
        }
        await Future.delayed(Duration(seconds: 2 * (attempt + 1)));
      }
    }
    return false;
  }

  Future<void> downloadAll(List<int> ns) async {
    if (busy) return;
    busy = true;
    paused = false;
    _push();
    for (final n in ns) {
      if (paused) break;
      if (state[n] == 'done') continue;
      final ok = await downloadOne(n);
      if (!ok && paused) break;
    }
    busy = false;
    _push();
  }

  void pause() {
    paused = true;
    busy = false;
    _push();
  }

  Future<String?> pathOf(int n) async {
    if (state[n] != 'done') return null;
    final d = await _dirReady();
    final f = _file(d, n);
    return await f.exists() ? f.path : null;
  }

  Future<void> deleteOne(int n) async {
    final d = await _dirReady();
    final f = _file(d, n);
    if (await f.exists()) await f.delete();
    state[n] = 'none';
    doneBytes = state.entries
        .where((e) => e.value == 'done')
        .fold<int>(0, (a, e) => a + (size[e.key] ?? 0));
    _push();
  }

  void refresh() => _push();

  void _push() {
    final cb = onState;
    if (cb == null) return;
    final payload = {
      'source': sourceReady ? sourceName : null,
      'total': totalBytes,
      'doneBytes': doneBytes,
      'busy': busy,
      'paused': paused,
      'error': lastError,
      'state': state.map((k, v) => MapEntry('$k', v)),
      'progress': progress.map((k, v) => MapEntry('$k', double.parse(v.toStringAsFixed(3)))),
      'size': size.map((k, v) => MapEntry('$k', v)),
    };
    cb(jsonEncode(payload));
  }
}
