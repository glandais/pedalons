import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// La page de l'éditeur riche (`assets/editor/index.html`), vue de l'écran
/// plein de `RichMarkdownEditorField` : de quoi lui parler et de quoi la
/// montrer. La WebView n'est **jamais réelle dans un test de widget**, qui
/// remplace [richEditorWebViewFactoryProvider] par une fausse page — le
/// pendant de `PlannerWebView` pour le planificateur (docs/LEDGER_*.md
/// MOB-160).
abstract interface class RichEditorWebView {
  /// Exécute [source] dans la page (`pedalons.load(…)`, `pedalons.cmd(…)`…).
  Future<void> runJavaScript(String source);

  /// Exécute [source] et rend sa valeur, telle que la plateforme la rend
  /// (Android : la chaîne JSON entre guillemets ; iOS : telle quelle).
  Future<Object> runJavaScriptReturningResult(String source);

  /// Le fond derrière la page tant qu'elle n'a rien peint.
  void setBackgroundColor(Color color);

  /// La page, corps entier de l'écran plein.
  Widget build(BuildContext context);

  /// Recharge la page depuis le début, après son arrêt : elle postera un
  /// nouveau `ready`.
  Future<void> reload();
}

/// Fabrique la page ; [onMessage] reçoit chaque message qu'elle poste sur
/// `PedalonsBridge`, en JSON, [onPageFinished] la fin de son chargement, et
/// [onStopped] apprend que le système a arrêté la page : elle ne montre plus
/// rien et ne répond plus.
typedef RichEditorWebViewFactory = RichEditorWebView Function({
  required void Function(String raw) onMessage,
  required VoidCallback onPageFinished,
  required VoidCallback onStopped,
});

final richEditorWebViewFactoryProvider = Provider<RichEditorWebViewFactory>(
  (Ref ref) => SystemRichEditorWebView.new,
);

/// La vraie page, chargée depuis les assets — `file://`, ni jeton ni adresse.
class SystemRichEditorWebView implements RichEditorWebView {
  SystemRichEditorWebView({
    required void Function(String raw) onMessage,
    required VoidCallback onPageFinished,
    required VoidCallback onStopped,
  }) {
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..enableZoom(false)
      ..addJavaScriptChannel(
        'PedalonsBridge',
        onMessageReceived: (JavaScriptMessage m) => onMessage(m.message),
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) => onPageFinished(),
          // Un lien du texte ne navigue pas dans l'éditeur.
          onNavigationRequest: (NavigationRequest r) =>
              r.url.startsWith('file:') || r.url.startsWith('about:')
              ? NavigationDecision.navigate
              : NavigationDecision.prevent,
          // iOS arrête le processus de la page quand la mémoire manque
          // (docs/LEDGER_*.md MOB-299). Lui seul : une autre ressource en
          // échec ne doit pas recharger une page qui marche.
          onWebResourceError: (WebResourceError error) {
            if (error.errorType ==
                WebResourceErrorType.webContentProcessTerminated) {
              onStopped();
            }
          },
        ),
      )
      ..loadFlutterAsset(_asset);
  }

  static const String _asset = 'assets/editor/index.html';

  late final WebViewController _controller;

  @override
  Future<void> runJavaScript(String source) =>
      _controller.runJavaScript(source);

  @override
  Future<Object> runJavaScriptReturningResult(String source) =>
      _controller.runJavaScriptReturningResult(source);

  @override
  void setBackgroundColor(Color color) => _controller.setBackgroundColor(color);

  @override
  Widget build(BuildContext context) => WebViewWidget(
    controller: _controller,
    // Rien d'autre ne défile à l'écran : la WebView prend tous les gestes.
    gestureRecognizers: <Factory<OneSequenceGestureRecognizer>>{
      Factory<EagerGestureRecognizer>(EagerGestureRecognizer.new),
    },
  );

  @override
  Future<void> reload() => _controller.loadFlutterAsset(_asset);
}
