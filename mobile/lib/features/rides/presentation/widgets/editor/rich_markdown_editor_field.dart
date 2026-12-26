import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../api/credential_scope.dart';
import '../../../../../api/generated/export.dart';
import '../../../../../api/pedalons_api_client.dart';
import '../../../../../core/logging/app_log.dart';
import '../../../../../core/logging/client_error.dart';
import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/theme/pdl_colors.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../core/theme/pdl_typography.dart';
import '../../../../../core/widgets/authenticated_image.dart';
import '../../../../../core/widgets/markdown_content.dart';
import '../../../../../keys.dart';
import '../../../domain/markdown_edit.dart';
import 'markdown_link_sheet.dart';
import 'rich_editor_web_view.dart';

/// L'éditeur du texte d'une sortie, d'un modèle de sortie, d'un parcours, d'une
/// annonce ou d'une publication : **l'éditeur Tiptap du site**, embarqué dans
/// une WebView (`assets/editor/`, construit par `pnpm build:mobile-editor`
/// dans `frontend/` — docs/LEDGER_*.md MOB-160).
///
/// Pourquoi pas un éditeur Flutter : le texte est du markdown écrit par le site
/// (sauts de ligne `\`, échappements, tableaux, directives `::asset{}`), et un
/// éditeur à modèle propre le réécrirait à chaque ouverture. Celui-ci prend le
/// schéma et la sérialisation du site (`markdownEditorExtensions`,
/// `AssetNodeBase`) : l'app écrit exactement ce que le site écrit.
///
/// Dans le formulaire, le champ n'est que **le texte rendu**, comme sur la
/// fiche ([MarkdownContent]) ; un toucher ouvre l'éditeur en plein écran. Une
/// WebView éditable au milieu d'une page qui défile se disputait le geste avec
/// elle, et sa barre d'outils, qui ne sert qu'à la frappe, n'avait pas de place
/// stable : en plein écran, la WebView est tout le corps et la barre est en
/// bas, au-dessus du clavier.
///
/// Le texte vit dans [controller], que l'éditeur tient à jour à chaque frappe.
/// La page ne connaît ni jeton ni adresse : les images passent par l'app, qui
/// les charge avec ses en-têtes et les lui rend en `data:`. [onInsertImage]
/// envoie une image et rend sa directive `::asset{}`, ou `null` si la personne
/// a renoncé ; nul, il **retire** l'outil image (le modèle de sortie n'a pas de
/// médias, ledger `MOB-78`). [fieldKey] est la clé de l'aperçu, que l'on
/// touche pour ouvrir l'éditeur.
class RichMarkdownEditorField extends StatefulWidget {
  const RichMarkdownEditorField({
    super.key,
    required this.controller,
    required this.title,
    this.fieldKey,
    this.images = const <AssetDto>[],
    this.onInsertImage,
    this.hintText,
    this.errorText,
    this.enabled = true,
    this.imageBusy = false,
  });

  final TextEditingController controller;

  /// Le titre de l'éditeur plein écran — celui de la section du formulaire.
  final String title;
  final Key? fieldKey;
  final List<AssetDto> images;
  final Future<String?> Function()? onInsertImage;
  final String? hintText;
  final String? errorText;
  final bool enabled;
  final bool imageBusy;

  @override
  State<RichMarkdownEditorField> createState() =>
      _RichMarkdownEditorFieldState();
}

class _RichMarkdownEditorFieldState extends State<RichMarkdownEditorField> {
  // Ce que le formulaire change pendant que l'éditeur est ouvert (une image
  // envoyée, son indicateur) : l'écran plein, route à part, ne se reconstruit
  // pas avec lui et l'écoute ici.
  late final ValueNotifier<List<AssetDto>> _images =
      ValueNotifier<List<AssetDto>>(widget.images);
  late final ValueNotifier<bool> _imageBusy = ValueNotifier<bool>(
    widget.imageBusy,
  );

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_onText);
  }

  @override
  void didUpdateWidget(RichMarkdownEditorField old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.removeListener(_onText);
      widget.controller.addListener(_onText);
    }
    _images.value = widget.images;
    _imageBusy.value = widget.imageBusy;
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onText);
    _images.dispose();
    _imageBusy.dispose();
    super.dispose();
  }

  void _onText() {
    if (mounted) setState(() {});
  }

  void _open() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _RichMarkdownEditorScreen(
          title: widget.title,
          controller: widget.controller,
          images: _images,
          imageBusy: _imageBusy,
          onInsertImage: widget.onInsertImage,
          hintText: widget.hintText,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String text = widget.controller.text;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Material(
          color: c.surface,
          shape: RoundedRectangleBorder(
            borderRadius: PdlRadii.mdAll,
            side: BorderSide(
              color: widget.errorText == null ? c.border : c.danger,
            ),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: widget.fieldKey,
            onTap: widget.enabled ? _open : null,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: PdlMetrics.media120),
              child: Padding(
                padding: const EdgeInsets.all(PdlSpacing.cardTight),
                child: text.trim().isEmpty
                    ? Text(
                        widget.hintText ?? '',
                        style: t.body.copyWith(color: c.textDimmed),
                      )
                    // Le rendu ne réagit pas aux touchers (un lien, une
                    // image) : le champ entier ouvre l'éditeur.
                    : IgnorePointer(
                        child: MarkdownContent(
                          data: text,
                          images: widget.images,
                        ),
                      ),
              ),
            ),
          ),
        ),
        if (widget.errorText != null)
          Padding(
            padding: const EdgeInsets.only(top: PdlSpacing.badgeGap),
            child: Text(
              widget.errorText!,
              style: t.sub.copyWith(color: c.danger),
            ),
          ),
      ],
    );
  }
}

/// Test Patrol uniquement : l'éditeur plein écran ouvert, pour y écrire sans
/// toucher la WebView (le pendant de `PlannerBridge.debugPlace`). [loaded]
/// passe à vrai une fois le texte chargé dans la page ; [insertText] écrit au
/// curseur, comme une frappe, et la page renvoie son `change`. Jamais lu par
/// l'app ; vidé quand l'écran se ferme.
abstract final class RichMarkdownEditorDebug {
  static bool loaded = false;
  static Future<void> Function(String text)? insertText;

  /// Comme [insertText], mais au curseur plutôt qu'au bout du document : dans
  /// la cellule d'un tableau (docs/LEDGER_*.md MOB-161).
  static Future<void> Function(String text)? typeAtCaret;

  /// La touche Entrée, là où est le curseur.
  static Future<void> Function()? pressEnter;

  /// Écrit au bout d'une cellule du premier tableau (ligne et colonne comptées
  /// depuis 0, l'en-tête est la ligne 0) et y laisse le curseur. Sur Android,
  /// le texte de [typeAtCaret] ne tient pas dans une cellule une fois
  /// [pressEnter] passée ; ici la cellule est visée directement, sans Entrée
  /// (docs/LEDGER_*.md MOB-161).
  static Future<void> Function(int row, int column, String text)? typeInCell;
}

/// L'éditeur en plein écran : le titre et le retour, la WebView, la barre
/// d'outils en bas — au-dessus du clavier quand il est ouvert.
class _RichMarkdownEditorScreen extends ConsumerStatefulWidget {
  const _RichMarkdownEditorScreen({
    required this.title,
    required this.controller,
    required this.images,
    required this.imageBusy,
    this.onInsertImage,
    this.hintText,
  });

  final String title;
  final TextEditingController controller;
  final ValueListenable<List<AssetDto>> images;
  final ValueListenable<bool> imageBusy;
  final Future<String?> Function()? onInsertImage;
  final String? hintText;

  @override
  ConsumerState<_RichMarkdownEditorScreen> createState() =>
      _RichMarkdownEditorScreenState();
}

class _RichMarkdownEditorScreenState
    extends ConsumerState<_RichMarkdownEditorScreen> {
  late final RichEditorWebView _web;
  final Dio _imageClient = Dio();
  bool _ready = false;

  /// Le dernier thème envoyé à la page ([_themeJson]).
  String _sentTheme = '';

  /// Le texte est dans la page : avant, `window.pedalons` peut ne pas exister
  /// et la barre d'outils reste inactive (docs/LEDGER_*.md MOB-221).
  bool _loaded = false;
  Map<String, bool> _active = const <String, bool>{};

  /// Au-delà, une page que le système arrête sans cesse (mémoire épuisée)
  /// bouclerait : on le dit, et la personne choisit de réessayer.
  static const int _maxReloads = 3;

  /// Rechargements automatiques depuis la dernière preuve que la page sert (un
  /// `change`) ou le dernier « Réessayer ». Un chargement réussi ne prouve
  /// rien : une page qui charge puis s'arrête bouclerait.
  int _reloads = 0;

  /// Change à chaque arrêt de la page : ce qui a commencé pour une page ne
  /// s'adresse pas à la suivante.
  int _page = 0;

  /// La page est arrêtée et ne se recharge plus seule.
  bool _stopped = false;

  static const MethodChannel _editorChannel = MethodChannel(
    'fr.pedalons.mobile/rich_editor',
  );

  @override
  void initState() {
    super.initState();
    widget.images.addListener(_onImages);
    _web = ref.read(richEditorWebViewFactoryProvider)(
      onMessage: (String raw) => _onMessage(raw),
      onPageFinished: () => _onReady(),
      onStopped: _onStopped,
    );
  }

  /// Le système a arrêté la page (docs/LEDGER_*.md MOB-299). Le texte est dans
  /// le formulaire à chaque frappe : la page se recharge seule, et [_onReady]
  /// le lui rend.
  void _onStopped() {
    if (!mounted) return;
    AppLog.instance.warn('rich_editor', 'page arrêtée par le système');
    final bool reload = !_stopped && _reloads < _maxReloads;
    _page++;
    _ready = false;
    RichMarkdownEditorDebug.loaded = false;
    setState(() {
      _loaded = false;
      _active = const <String, bool>{};
      _stopped = !reload;
    });
    if (!reload) return;
    _reloads++;
    unawaited(_reload());
  }

  void _retry() {
    _reloads = 0;
    setState(() => _stopped = false);
    unawaited(_reload());
  }

  Future<void> _reload() async {
    final int page = _page;
    try {
      await _web.reload();
    } on Object catch (error) {
      if (!mounted || page != _page) return;
      _logFailure('reload', error);
      setState(() => _stopped = true);
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _web.setBackgroundColor(context.pdl.surface);
    // Le thème et la taille de texte ne sont lus qu'au chargement : un
    // changement pendant que l'éditeur est ouvert part seul à la page, sans
    // toucher au texte, au curseur ni à l'historique (MOB-161).
    _syncTheme();
  }

  void _syncTheme() {
    if (!_loaded) return;
    final String theme = _themeJson();
    if (theme == _sentTheme) return;
    _sentTheme = theme;
    _js('pedalons.setTheme($theme)');
  }

  /// Les couleurs et la taille de texte du thème courant, en JSON.
  String _themeJson() {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    String css(Color color) {
      final int argb = color.toARGB32();
      return '#${(argb & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
    }

    return jsonEncode(<String, Object>{
      'text': css(c.text),
      'muted': css(c.textDimmed),
      'background': css(c.surface),
      'border': css(c.border),
      'accent': css(c.primary),
      'surface': css(c.surfaceAlt),
      'fontSize': editorFontSize(
        t.body.fontSize ?? 15,
        MediaQuery.textScalerOf(context),
        defaultTargetPlatform,
      ),
    });
  }

  @override
  void dispose() {
    widget.images.removeListener(_onImages);
    if (RichMarkdownEditorDebug.insertText == _debugInsertText) {
      RichMarkdownEditorDebug.loaded = false;
      RichMarkdownEditorDebug.insertText = null;
      RichMarkdownEditorDebug.typeAtCaret = null;
      RichMarkdownEditorDebug.pressEnter = null;
      RichMarkdownEditorDebug.typeInCell = null;
    }
    _imageClient.close();
    super.dispose();
  }

  /// Une commande à la page. Son échec part au journal, pas en erreur non
  /// attrapée : le texte est intact, la commande est seulement sans effet.
  Future<void> _js(String source) async {
    try {
      await _web.runJavaScript(source);
    } on Object catch (error) {
      _logFailure(source, error);
    }
  }

  /// Le nom de la fonction seulement : ses arguments portent le texte.
  void _logFailure(String source, Object error) => AppLog.instance.warn(
    'rich_editor',
    '${source.split('(').first}: ${describeError(error)}',
  );

  List<Map<String, String?>> _assetRefs() => <Map<String, String?>>[
    for (final AssetDto a in widget.images.value)
      <String, String?>{'id': a.id, 'imageUrl': a.imageUrl, 'url': a.url},
  ];

  void _onImages() {
    if (_ready) _js('pedalons.setImages(${jsonEncode(_assetRefs())})');
  }

  /// Le texte, les images et le thème, puis le curseur à la fin du texte et le
  /// clavier ouvert : on ouvre l'éditeur pour écrire.
  Future<void> _onReady() async {
    if (_ready || !mounted) return;
    _ready = true;
    final int page = _page;
    final String theme = _themeJson();
    _sentTheme = theme;
    // Sans [_js] : un texte qui ne se charge pas doit être remonté, et la barre
    // rester inactive.
    try {
      await _web.runJavaScript(
        'pedalons.load(${jsonEncode(widget.controller.text)}, '
        '${jsonEncode(_assetRefs())}, ${jsonEncode(widget.hintText ?? '')}, '
        '$theme)',
      );
    } on Object catch (error) {
      // La page s'est arrêtée pendant le chargement : la suivante le refait.
      if (page == _page) rethrow;
      _logFailure('pedalons.load', error);
      return;
    }
    if (!mounted || page != _page) return;
    setState(() => _loaded = true);
    // Un changement survenu pendant le chargement.
    _syncTheme();
    // Page rechargée sous une feuille (l'adresse d'un lien) : le focus et le
    // clavier restent à la feuille.
    if (ModalRoute.of(context)?.isCurrent ?? true) {
      await _js('pedalons.focusEnd()');
      await _showKeyboard();
    }
    if (!mounted || page != _page) return;
    RichMarkdownEditorDebug.insertText = _debugInsertText;
    RichMarkdownEditorDebug.typeAtCaret = _debugType;
    RichMarkdownEditorDebug.pressEnter = _debugEnter;
    RichMarkdownEditorDebug.typeInCell = _debugTypeInCell;
    RichMarkdownEditorDebug.loaded = true;
  }

  /// [RichMarkdownEditorDebug.insertText] : le texte au bout du document, par
  /// la commande d'édition du navigateur, que ProseMirror lit comme une frappe.
  Future<void> _debugInsertText(String text) async {
    await _js('pedalons.focusEnd()');
    await _debugType(text);
  }

  Future<void> _debugType(String text) =>
      _js('document.execCommand("insertText", false, ${jsonEncode(text)})');

  /// La touche telle que ProseMirror la lit : un `keydown` sur l'éditeur.
  Future<void> _debugEnter() => _js(
    'document.querySelector(".ProseMirror").dispatchEvent(new KeyboardEvent('
    '"keydown", {key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true}))',
  );

  /// [RichMarkdownEditorDebug.typeInCell] : la sélection du navigateur au bout
  /// du paragraphe de la cellule — avant le `<br>` d'un paragraphe vide —,
  /// annoncée à ProseMirror sans attendre, puis la commande d'édition. Sans
  /// [_js] : une cellule introuvable fait échouer le test.
  Future<void> _debugTypeInCell(int row, int column, String text) =>
      _web.runJavaScript(
        '(function(){'
        'var root=document.querySelector(".ProseMirror");'
        'var row=root.querySelectorAll("table tr")[$row];'
        'var cell=row&&row.querySelectorAll("th, td")[$column];'
        'if(!cell)throw new Error("no cell $row,$column");'
        'var p=cell.querySelector("p")||cell;'
        'root.focus();'
        'var range=document.createRange();'
        'var last=p.lastChild;'
        'if(last&&last.nodeName==="BR"){range.setStartBefore(last);}'
        'else{range.selectNodeContents(p);range.collapse(false);}'
        'var sel=window.getSelection();'
        'sel.removeAllRanges();sel.addRange(range);'
        'document.dispatchEvent(new Event("selectionchange"));'
        'document.execCommand("insertText", false, ${jsonEncode(text)});'
        '})()',
      );

  /// Un `focus()` en JavaScript, sans geste de la personne, n'ouvre pas le
  /// clavier : Android le demande pour la WebView
  /// (`MainActivity.showEditorKeyboard`). Rien sur iOS pour l'instant.
  Future<void> _showKeyboard() async {
    if (defaultTargetPlatform != TargetPlatform.android) return;
    try {
      await _editorChannel.invokeMethod<bool>('showKeyboard');
    } on PlatformException {
      // Le clavier reste fermé : un toucher dans le texte l'ouvre.
    }
  }

  Future<void> _onMessage(String raw) async {
    final Map<String, dynamic> msg = jsonDecode(raw) as Map<String, dynamic>;
    switch (msg['type']) {
      case 'ready':
        await _onReady();
      case 'change':
        // Une page qui n'a pas encore reçu le texte ne l'écrase pas.
        if (!_ready) return;
        _reloads = 0;
        widget.controller.text = msg['markdown'] as String;
      case 'state':
        if (!mounted) return;
        setState(() => _active = (msg['active'] as Map).cast<String, bool>());
      case 'image':
        await _sendImage(msg['key'] as String, msg['url'] as String);
    }
  }

  /// Charge une image avec les en-têtes de l'app — ceux d'[AuthenticatedImage],
  /// pour l'origine de l'API seulement — et la passe à la page.
  Future<void> _sendImage(String key, String url) async {
    final String resolved = resolveImageUrl(url);
    final String? token = ref.read(accessTokenHolderProvider);
    try {
      final Response<List<int>> res = await _imageClient.get<List<int>>(
        resolved,
        options: Options(
          responseType: ResponseType.bytes,
          headers: authHeadersFor(resolved, token),
        ),
      );
      final String type =
          res.headers.value(Headers.contentTypeHeader) ?? 'image/jpeg';
      final String dataUrl = 'data:$type;base64,${base64Encode(res.data!)}';
      if (!mounted) return;
      await _js('pedalons.image(${jsonEncode(key)}, ${jsonEncode(dataUrl)})');
    } on DioException {
      // L'image reste vide dans l'éditeur ; le texte, lui, garde sa directive.
    }
  }

  void _cmd(String name) => _js('pedalons.cmd(${jsonEncode(name)})');

  Future<void> _link() async {
    // La sélection de la page devient le lien ; un lien sous le curseur se
    // modifie. La page garde sa sélection pendant que la feuille a le focus.
    const String source = 'pedalons.linkContext()';
    final Object raw;
    try {
      raw = await _web.runJavaScriptReturningResult(source);
    } on Object catch (error) {
      _logFailure(source, error);
      return;
    }
    if (!mounted) return;
    // Android rend la chaîne JSON entre guillemets, iOS telle quelle.
    final Object decoded = raw is String && raw.startsWith('"')
        ? jsonDecode(raw) as Object
        : raw;
    final Map<String, dynamic> ctx =
        jsonDecode(decoded.toString()) as Map<String, dynamic>;
    final String href = ctx['href'] as String? ?? '';
    final ({String url, String label})? link = await askMarkdownLink(
      context,
      selectedText: ctx['text'] as String?,
      initialUrl: href.isEmpty ? null : href,
    );
    if (link == null || !mounted) {
      await _showKeyboard();
      return;
    }
    await _js(
      'pedalons.setLink(${jsonEncode(link.url)}, ${jsonEncode(link.label)})',
    );
    // La feuille a fermé le clavier.
    await _showKeyboard();
  }

  Future<void> _image() async {
    final Future<String?> Function()? insert = widget.onInsertImage;
    if (insert == null) return;
    final String? directive = await insert();
    if (directive == null || !mounted) return;
    if (!_ready) {
      // La page s'est arrêtée pendant le choix : l'image, déjà envoyée, va au
      // bout du texte, que la page rechargée recevra.
      final String text = widget.controller.text;
      widget.controller.value = insertBlock(
        TextEditingValue(
          text: text,
          selection: TextSelection.collapsed(offset: text.length),
        ),
        directive,
      );
      return;
    }
    // La nouvelle image n'arrive dans [widget.images] qu'au prochain build du
    // formulaire : la page la redemande à `setImages` ([_onImages]).
    await _js('pedalons.insertDirective(${jsonEncode(directive)})');
    // Le sélecteur de photos a fermé le clavier.
    await _showKeyboard();
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    Widget tool(
      IconData icon,
      String labelKey,
      VoidCallback onTap, {
      String? state,
      bool enabled = true,
      Key? key,
    }) {
      final bool on = state != null && (_active[state] ?? false);
      return IconButton(
        key: key,
        icon: Icon(icon, size: 22),
        color: on ? c.primary : c.text,
        isSelected: on,
        tooltip: labelKey.tr(),
        constraints: const BoxConstraints(
          minWidth: PdlMetrics.tapTarget,
          minHeight: PdlMetrics.tapTarget,
        ),
        onPressed: _loaded && enabled ? onTap : null,
      );
    }

    // Dans un tableau, la barre ne garde que ce qu'une cellule accepte : un
    // titre, une liste ou une image n'y tiennent pas en markdown
    // (docs/LEDGER_*.md MOB-161). Le nom de l'action reste dans l'infobulle,
    // que le lecteur d'écran lit (MOB-304).
    Widget tableTool(
      IconData icon,
      String labelKey,
      String command, {
      String? allowed,
    }) => tool(
      icon,
      labelKey,
      () => _cmd(command),
      enabled: allowed == null || (_active[allowed] ?? false),
      key: keys.richEditor.tableTool(command),
    );

    final bool inTable = _active['table'] ?? false;
    final Widget bold = tool(
      PdlIcons.formatBold,
      'rides.editor.toolbar.bold',
      () => _cmd('bold'),
      state: 'bold',
    );
    final Widget italic = tool(
      PdlIcons.formatItalic,
      'rides.editor.toolbar.italic',
      () => _cmd('italic'),
      state: 'italic',
    );
    final Widget link = tool(
      PdlIcons.link,
      'rides.editor.toolbar.link',
      _link,
      state: 'link',
    );
    final List<Widget> textTools = <Widget>[
      bold,
      italic,
      tool(
        PdlIcons.formatHeading,
        'rides.editor.toolbar.heading',
        () => _cmd('heading'),
        state: 'heading',
      ),
      if (widget.onInsertImage != null)
        ValueListenableBuilder<bool>(
          valueListenable: widget.imageBusy,
          builder: (_, bool busy, _) => busy
              ? const SizedBox(
                  width: PdlMetrics.tapTarget,
                  height: PdlMetrics.tapTarget,
                  child: Center(child: CircularProgressIndicator.adaptive()),
                )
              : tool(PdlIcons.imageAdd, 'rides.editor.toolbar.image', _image),
        ),
      tool(
        PdlIcons.formatBullets,
        'rides.editor.toolbar.bullets',
        () => _cmd('bulletList'),
        state: 'bulletList',
      ),
      tool(
        PdlIcons.formatNumbers,
        'rides.editor.toolbar.numbers',
        () => _cmd('orderedList'),
        state: 'orderedList',
      ),
      tool(
        PdlIcons.formatQuote,
        'rides.editor.toolbar.quote',
        () => _cmd('blockquote'),
        state: 'blockquote',
      ),
      tool(
        PdlIcons.formatTable,
        'rides.editor.toolbar.table',
        () => _cmd('insertTable'),
        key: keys.richEditor.tableTool('insertTable'),
      ),
      link,
    ];
    final List<Widget> tableTools = <Widget>[
      bold,
      italic,
      link,
      tableTool(
        PdlIcons.tableRowBefore,
        'rides.editor.toolbar.rowBefore',
        'rowBefore',
        allowed: 'canRowBefore',
      ),
      tableTool(
        PdlIcons.tableRowAfter,
        'rides.editor.toolbar.rowAfter',
        'rowAfter',
      ),
      tableTool(
        PdlIcons.tableColumnBefore,
        'rides.editor.toolbar.columnBefore',
        'columnBefore',
      ),
      tableTool(
        PdlIcons.tableColumnAfter,
        'rides.editor.toolbar.columnAfter',
        'columnAfter',
      ),
      tableTool(
        PdlIcons.tableRowDelete,
        'rides.editor.toolbar.deleteRow',
        'deleteRow',
        allowed: 'canDeleteRow',
      ),
      tableTool(
        PdlIcons.tableColumnDelete,
        'rides.editor.toolbar.deleteColumn',
        'deleteColumn',
        allowed: 'canDeleteColumn',
      ),
      tableTool(
        PdlIcons.tableDelete,
        'rides.editor.toolbar.deleteTable',
        'deleteTable',
      ),
    ];

    final Widget toolbar = Material(
      color: c.surface,
      child: Container(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: c.border)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: PdlSpacing.badgeGap),
            child: SingleChildScrollView(
              // Une barre qui change de contenu repart de son début.
              key: ValueKey<bool>(inTable),
              scrollDirection: Axis.horizontal,
              child: Row(children: inTable ? tableTools : textTools),
            ),
          ),
        ),
      ),
    );

    return PdlScreenScaffold(
      key: keys.richEditor.screen,
      backgroundColor: c.surface,
      appBar: PdlAppBar(
        title: widget.title,
        onBack: () => Navigator.of(context).maybePop(),
        backSemanticLabel: 'common.back'.tr(),
        backKey: keys.richEditor.back,
      ),
      actionBar: toolbar,
      body: Stack(
        fit: StackFit.expand,
        children: <Widget>[
          _web.build(context),
          if (_stopped)
            ColoredBox(
              color: c.surface,
              child: Center(
                child: SingleChildScrollView(
                  child: PdlEmptyState(
                    variant: PdlEmptyVariant.error,
                    title: 'rides.editor.stopped.title'.tr(),
                    message: 'rides.editor.stopped.message'.tr(),
                    actions: <Widget>[
                      PdlButton(label: 'common.retry'.tr(), onPressed: _retry),
                      PdlButton(
                        label: 'common.back'.tr(),
                        variant: PdlButtonVariant.outline,
                        onPressed: () => Navigator.of(context).maybePop(),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// La taille du texte de l'éditeur, en px CSS. La WebView d'Android applique
/// d'elle-même la taille de texte du système (vu à 130 % le 2026-12-11) ;
/// WKWebView, elle, ignore Dynamic Type : sans ce facteur, l'éditeur restait à
/// 15 px à la plus grande taille de texte d'iOS, sous un titre de page agrandi
/// (docs/LEDGER_*.md MOB-161).
@visibleForTesting
double editorFontSize(
  double base,
  TextScaler scaler,
  TargetPlatform platform,
) => platform == TargetPlatform.iOS ? scaler.scale(base) : base;
