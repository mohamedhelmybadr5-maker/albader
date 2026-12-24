import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Color(0xFF0B1412),
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: Color(0xFF0B1412),
    systemNavigationBarIconBrightness: Brightness.light,
  ));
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
      home: const BadrHome(),
    );
  }
}

class BadrHome extends StatefulWidget {
  const BadrHome({super.key});

  @override
  State<BadrHome> createState() => _BadrHomeState();
}

class _BadrHomeState extends State<BadrHome> {
  InAppLocalhostServer? _server;
  InAppWebViewController? _web;
  String _url = '';
  bool _booted = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    String url;
    try {
      final server = InAppLocalhostServer(documentRoot: 'assets/web', port: 8080);
      await server.start();
      _server = server;
      url = 'http://localhost:8080/index.html';
    } catch (_) {
      // fall back to the bundled asset path if the local server cannot start
      url = 'file:///android_asset/flutter_assets/assets/web/index.html';
    }
    if (!mounted) return;
    setState(() {
      _url = url;
      _booted = true;
    });
  }

  @override
  void dispose() {
    _server?.close();
    super.dispose();
  }

  Future<bool> _onBack() async {
    if (_web != null && await _web!.canGoBack()) {
      await _web!.goBack();
      return false;
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) async {
        if (didPop) return;
        final exit = await _onBack();
        if (exit) {
          await SystemNavigator.pop();
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xFF0A1311),
        body: SafeArea(
          top: false,
          bottom: false,
          child: !_booted
              ? const Center(
                  child: CircularProgressIndicator(color: Color(0xFFC8A862)),
                )
              : InAppWebView(
                  initialUrlRequest: URLRequest(url: WebUri(_url)),
                  initialSettings: InAppWebViewSettings(
                    javaScriptEnabled: true,
                    domStorageEnabled: true,
                    databaseEnabled: true,
                    allowFileAccess: true,
                    allowContentAccess: true,
                    allowFileAccessFromFileURLs: true,
                    allowUniversalAccessFromFileURLs: true,
                    mediaPlaybackRequiresUserGesture: false,
                    supportZoom: false,
                    disableHorizontalScroll: true,
                    useHybridComposition: true,
                    transparentBackground: false,
                    isInspectable: false,
                  ),
                  onWebViewCreated: (controller) => _web = controller,
                  onReceivedError: (controller, request, error) async {
                    // if the local server cannot serve the page, fall back to the bundled assets
                    final url = request.url.toString();
                    if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) {
                      await controller.loadUrl(
                        urlRequest: URLRequest(
                          url: WebUri('file:///android_asset/flutter_assets/assets/web/index.html'),
                        ),
                      );
                    }
                  },
                ),
        ),
      ),
    );
  }
}
