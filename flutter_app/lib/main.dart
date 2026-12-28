import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:just_audio/just_audio.dart';
import 'package:just_audio_background/just_audio_background.dart';

import 'audio_store.dart';

/// البدر — غلاف Flutter: يقدّم ملفات التطبيق من داخل الـAPK عبر أصل https داخلي
/// (بدون أي socket وبدون إذن إنترنت)، ويشغّل التلاوة بمشغل أصلي في الخلفية.
/// ملفات التطبيق تُقدَّم من داخل الـAPK عبر file:// — بلا أي شبكة وبلا اعتراض طلبات،
/// وهذا أسرع وأثبت من أصل https داخلي.
const String kEntry = 'file:///android_asset/flutter_assets/assets/web/index.html';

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
  bool _ready = false;          // الويب أخبرنا أنه جهز
  bool _splashDone = false;     // المقدمة انتهت (بحد أقصى زمني)
  String? _error;               // رسالة خطأ تُعرض بدل التعليق
  final List<String> _logs = <String>[];
  Timer? _splashTimer;
  Timer? _watchdog;

  final AudioPlayer _player = AudioPlayer();
  final AudioStore _store = AudioStore();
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
    _store.onState = (json) => _eval("window.BADR_DL && window.BADR_DL($json)");
    _store.init();
    // المقدمة لا تحجب التطبيق أكثر من ١.٢ ثانية مهما حدث
    _splashTimer = Timer(const Duration(milliseconds: 1200), () {
      if (mounted) setState(() => _splashDone = true);
    });
    // صافرة إنذار: لو لم يجهز الويب في ٨ ثوانٍ نعرض رسالة بدل التعليق
    _watchdog = Timer(const Duration(seconds: 8), () {
      if (mounted && !_ready && _error == null) {
        setState(() => _error = 'لم يكتمل تحميل الواجهة في الوقت المتوقع.');
      }
    });
  }

  @override
  void dispose() {
    _splashTimer?.cancel();
    _watchdog?.cancel();
    _player.dispose();
    super.dispose();
  }

  String _assetPath(int n) => 'assets/audio/${n.toString().padLeft(3, '0')}.ogg';

  Future<void> _play(int n) async {
    try {
      final path = await _store.pathOf(n);
      if (path == null) {
        // السورة غير منزّلة بعد: ابدأ تنزيلها وابدأ التشغيل بعدها
        _eval("window.BADR_DL_NEEDED && window.BADR_DL_NEEDED($n)");
        final ok = await _store.downloadOne(n);
        if (!ok) {
          _eval("window.BADR_AUDIO_ERROR && window.BADR_AUDIO_ERROR('تعذر تنزيل السورة، تحقق من الاتصال')");
          return;
        }
      }
      _cur = n;
      final file = await _store.pathOf(n);
      if (file == null) return;
      final surahName = _surahName(n);
      await _player.setAudioSource(AudioSource.file(
        file,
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

  void _markReady() {
    if (!mounted) return;
    setState(() {
      _ready = true;
      _error = null;
      _splashDone = true;
    });
  }

  void _retry() {
    setState(() {
      _error = null;
      _ready = false;
    });
    _web?.loadUrl(urlRequest: URLRequest(url: WebUri(kEntry)));
    _watchdog?.cancel();
    _watchdog = Timer(const Duration(seconds: 8), () {
      if (mounted && !_ready && _error == null) {
        setState(() => _error = 'لم يكتمل تحميل الواجهة في الوقت المتوقع.');
      }
    });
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
                initialUrlRequest: URLRequest(url: WebUri(kEntry)),
                initialSettings: InAppWebViewSettings(
                  javaScriptEnabled: true,
                  domStorageEnabled: true,
                  databaseEnabled: true,
                  allowFileAccess: true,
                  allowFileAccessFromFileURLs: true,
                  allowUniversalAccessFromFileURLs: true,
                  mediaPlaybackRequiresUserGesture: false,
                  supportZoom: false,
                  transparentBackground: false,
                  isInspectable: false,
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
                  controller.addJavaScriptHandler(
                    handlerName: 'badrDl',
                    callback: (args) async {
                      if (args.isEmpty) return null;
                      final m = args.first;
                      if (m is! Map) return null;
                      final op = '${m['op'] ?? ''}';
                      final n = int.tryParse('${m['n'] ?? 0}') ?? 0;
                      if (op == 'one' && n > 0) {
                        await _store.downloadOne(n);
                      } else if (op == 'all') {
                        final ns = <int>[for (var i = 1; i <= 114; i++) i];
                        await _store.downloadAll(ns);
                      } else if (op == 'pause') {
                        _store.pause();
                      } else if (op == 'delete' && n > 0) {
                        await _store.deleteOne(n);
                      } else if (op == 'state') {
                        _store.refresh();
                      }
                      return null;
                    },
                  );
                  controller.addJavaScriptHandler(
                    handlerName: 'badrReady',
                    callback: (args) {
                      _markReady();
                      return null;
                    },
                  );
                  controller.addJavaScriptHandler(
                    handlerName: 'badrBootError',
                    callback: (args) {
                      final msg = args.isNotEmpty ? '${args.first}' : 'خطأ غير معروف';
                      _logs.add('boot: $msg');
                      _markReady();
                      return null;
                    },
                  );
                },
                onLoadStop: (controller, url) {
                  _eval("window.BADR_IN_NATIVE = true;");
                  _store.refresh();
                },
                onReceivedError: (controller, request, error) {
                  if (request.isForMainFrame == true) {
                    _logs.add('load: ${error.description}');
                    if (mounted && !_ready) {
                      setState(() => _error = 'تعذر فتح واجهة التطبيق.\n${error.description}');
                    }
                  }
                },
                onConsoleMessage: (controller, msg) {
                  if (msg.messageLevel == ConsoleMessageLevel.ERROR) {
                    _logs.add('js: ${msg.message}');
                    if (_logs.length > 12) _logs.removeAt(0);
                  }
                },
              ),
              IgnorePointer(
                ignoring: _splashDone,
                child: AnimatedOpacity(
                  opacity: _splashDone ? 0 : 1,
                  duration: const Duration(milliseconds: 220),
                  child: const _Splash(),
                ),
              ),
              if (_error != null)
                _ErrorView(
                  message: _error!,
                  details: _logs.isEmpty ? null : _logs.last,
                  onRetry: _retry,
                ),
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

/// شاشة خطأ واضحة بدل التعليق: تشرح المشكلة وتتيح إعادة المحاولة.
class _ErrorView extends StatelessWidget {
  const _ErrorView({required this.message, required this.onRetry, this.details});
  final String message;
  final String? details;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: const Color(0xFF0A1311),
      alignment: Alignment.center,
      padding: const EdgeInsets.symmetric(horizontal: 28),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.error_outline, color: Color(0xFFC8A862), size: 44),
          const SizedBox(height: 14),
          const Text('تعذّر فتح التطبيق',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Color(0xFFE6D19B))),
          const SizedBox(height: 10),
          Text(message,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13, height: 1.7, color: Color(0xFFB9C6C0))),
          if (details != null) ...[
            const SizedBox(height: 10),
            Text(details!,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11, color: Color(0xFF7E8C86))),
          ],
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: onRetry,
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFC8A862),
              foregroundColor: const Color(0xFF0A1311),
              padding: const EdgeInsets.symmetric(horizontal: 34, vertical: 12),
            ),
            child: const Text('إعادة المحاولة', style: TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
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
