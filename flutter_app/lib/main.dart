import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:just_audio/just_audio.dart';
import 'package:just_audio_background/just_audio_background.dart';

/// البدر — غلاف Flutter: يقدّم ملفات التطبيق من داخل الـAPK عبر أصل https داخلي
/// (بدون أي socket وبدون إذن إنترنت)، ويشغّل التلاوة بمشغل أصلي في الخلفية.
const String kOrigin = 'https://appassets.androidplatform.net';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Color(0xFF0A1311),
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: Color(0xFF0A1311),
    systemNavigationBarIconBrightness: Brightness.light,
  ));
  try {
    await JustAudioBackground.init(
      androidNotificationChannelId: 'com.mohamedbadr.albader.audio',
      androidNotificationChannelName: 'تلاوة القرآن',
      androidNotificationOngoing: true,
    );
  } catch (_) {}
  runApp(const BadrApp());
}

class BadrApp extends StatelessWidget {
  const BadrApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'البدر',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0A1311),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFC8A862),
          surface: Color(0xFF12211D),
        ),
      ),
      home: const BadrShell(),
    );
  }
}

class BadrShell extends StatefulWidget {
  const BadrShell({super.key});

  @override
  State<BadrShell> createState() => _BadrShellState();
}

class _BadrShellState extends State<BadrShell> {
  InAppWebViewController? _web;
  bool _ready = false;

  final AudioPlayer _player = AudioPlayer();
  int _cur = 0;
  bool _repeat = false;
  bool _playing = false;

  @override
  void initState() {
    super.initState();
    _player.playerStateStream.listen((s) {
      _playing = s.playing;
      _pushState();
    });
    _player.positionStream.listen((_) => _pushState());
    _player.durationStream.listen((_) => _pushState());
  }

  @override
  void dispose() {
    _player.dispose();
    super.dispose();
  }

  String _assetPath(int n) => 'assets/audio/${n.toString().padLeft(3, '0')}.ogg';

  Future<void> _play(int n) async {
    try {
      _cur = n;
      final surahName = _surahName(n);
      await _player.setAudioSource(AudioSource.asset(
        _assetPath(n),
        tag: MediaItem(
          id: '$n',
          title: 'سورة $surahName',
          artist: 'مشاري راشد العفاسي',
          album: 'القرآن الكريم — البدر',
        ),
      ));
      await _player.play();
      _pushState();
    } catch (e) {
      _eval("window.BADR_AUDIO_ERROR && window.BADR_AUDIO_ERROR('${_esc(e.toString())}')");
    }
  }

  static const List<String> _names = [
    'الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس',
    'هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه',
    'الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم',
    'لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر',
    'فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق',
    'الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة',
    'الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج',
    'نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس',
    'التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد',
    'الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات',
    'القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر',
    'المسد','الإخلاص','الفلق','الناس'
  ];

  String _surahName(int n) => (n >= 1 && n <= 114) ? _names[n - 1] : '';

  String _esc(String s) => s.replaceAll('\\', '').replaceAll("'", '').replaceAll('\n', ' ');

  void _eval(String js) {
    _web?.evaluateJavascript(source: js);
  }

  void _pushState() {
    final st = {
      'cur': _cur,
      'playing': _playing,
      'position': _player.position.inMilliseconds,
      'duration': (_player.duration?.inMilliseconds) ?? 0,
      'repeat': _repeat,
    };
    _eval("window.BADR_NATIVE && window.BADR_NATIVE(${jsonEncode(st)})");
  }

  Future<void> _handle(String op, int n) async {
    switch (op) {
      case 'play':
        await _play(n);
        break;
      case 'pause':
        await _player.pause();
        break;
      case 'resume':
        await _player.play();
        break;
      case 'stop':
        await _player.stop();
        break;
      case 'next':
        await _play(_cur < 114 ? _cur + 1 : 1);
        break;
      case 'prev':
        await _play(_cur > 1 ? _cur - 1 : 114);
        break;
      case 'repeat':
        _repeat = !_repeat;
        await _player.setLoopMode(_repeat ? LoopMode.one : LoopMode.off);
        _pushState();
        break;
      case 'seek':
        await _player.seek(Duration(milliseconds: n));
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) async {
        if (didPop) return;
        final canBack = await _web?.canGoBack() ?? false;
        if (canBack) {
          await _web?.goBack();
        } else {
          await SystemNavigator.pop();
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xFF0A1311),
        body: SafeArea(
          top: false,
          bottom: false,
          child: Stack(
            children: [
              InAppWebView(
                initialUrlRequest: URLRequest(url: WebUri('$kOrigin/index.html')),
                initialSettings: InAppWebViewSettings(
                  javaScriptEnabled: true,
                  domStorageEnabled: true,
                  databaseEnabled: true,
                  useShouldInterceptRequest: true,
                  mediaPlaybackRequiresUserGesture: false,
                  supportZoom: false,
                  transparentBackground: false,
                  isInspectable: false,
                  allowFileAccess: false,
                  allowContentAccess: false,
                  geolocationEnabled: true,
                ),
                onWebViewCreated: (controller) {
                  _web = controller;
                  controller.addJavaScriptHandler(
                    handlerName: 'badrAudio',
                    callback: (args) async {
                      if (args.isEmpty) return null;
                      final m = args.first;
                      if (m is Map) {
                        await _handle((m['op'] ?? '').toString(), int.tryParse('${m['n'] ?? 0}') ?? 0);
                      }
                      return null;
                    },
                  );
                },
                onLoadStop: (controller, url) {
                  if (!_ready) setState(() => _ready = true);
                  _eval("window.BADR_IN_NATIVE = true;");
                },
                shouldInterceptRequest: (controller, request) async {
                  final uri = request.url;
                  if (!uri.toString().startsWith(kOrigin)) return null;
                  var path = uri.path;
                  if (path.isEmpty || path == '/') path = '/index.html';
                  final rel = path.startsWith('/') ? path.substring(1) : path;
                  try {
                    final data = await rootBundle.load('assets/web/$rel');
                    return WebResourceResponse(
                      contentType: _mime(rel),
                      data: data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes),
                    );
                  } catch (_) {
                    return WebResourceResponse(contentType: 'text/plain', data: Uint8List(0), statusCode: 404);
                  }
                },
              ),
              if (!_ready) const _Splash(),
            ],
          ),
        ),
      ),
    );
  }

  String _mime(String path) {
    if (path.endsWith('.html')) return 'text/html';
    if (path.endsWith('.css')) return 'text/css';
    if (path.endsWith('.js')) return 'application/javascript';
    if (path.endsWith('.json')) return 'application/json';
    if (path.endsWith('.woff2')) return 'font/woff2';
    if (path.endsWith('.png')) return 'image/png';
    if (path.endsWith('.webmanifest')) return 'application/manifest+json';
    return 'application/octet-stream';
  }
}

/// مقدمة مرسومة: أخضر غامق متدرج، هلال ذهبي، وزخرفة أرابيسك.
class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: RadialGradient(
          center: Alignment(0, -0.35),
          radius: 1.15,
          colors: [Color(0xFF15352A), Color(0xFF0A1311)],
        ),
      ),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 150,
              height: 150,
              child: CustomPaint(painter: _OrnamentPainter()),
            ),
            const SizedBox(height: 18),
            const Text(
              'البدر',
              style: TextStyle(
                fontFamily: 'serif',
                fontSize: 44,
                color: Color(0xFFE6D19B),
                letterSpacing: 2,
              ),
            ),
            const SizedBox(height: 10),
            const SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFFC8A862)),
            ),
          ],
        ),
      ),
    );
  }
}

class _OrnamentPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = size.width / 2;
    final gold = Paint()
      ..color = const Color(0xFFC8A862)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;

    // نجمة ثمانية
    final path = Path();
    for (var i = 0; i < 16; i++) {
      final a = (i * 22.5) * 3.1415926535 / 180 - 3.1415926535 / 2;
      final rad = i.isEven ? r : r * 0.62;
      final p = Offset(c.dx + rad * math.cos(a), c.dy + rad * math.sin(a));
      if (i == 0) {
        path.moveTo(p.dx, p.dy);
      } else {
        path.lineTo(p.dx, p.dy);
      }
    }
    path.close();
    canvas.drawPath(path, gold..color = const Color(0x66C8A862));

    // هلال
    final moon = Paint()..color = const Color(0xFFE6D19B);
    canvas.drawCircle(c, r * 0.46, moon);
    canvas.drawCircle(Offset(c.dx + r * 0.22, c.dy - r * 0.06), r * 0.42,
        Paint()..color = const Color(0xFF10221C));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
