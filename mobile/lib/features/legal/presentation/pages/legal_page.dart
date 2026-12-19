import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/adaptive/adaptive.dart';
import '../../../../core/widgets/widgets.dart';
import '../../../../keys.dart';
import '../../../feedback/presentation/auto_error_reports_card.dart';

enum LegalPageType { privacy, terms }

class LegalPage extends StatefulWidget {
  final LegalPageType type;

  const LegalPage({super.key, required this.type});

  @override
  State<LegalPage> createState() => _LegalPageState();
}

class _LegalPageState extends State<LegalPage> {
  String? _markdown;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _loadMarkdown();
  }

  Future<void> _loadMarkdown() async {
    final lang = context.locale.languageCode == 'fr' ? 'fr' : 'en';
    final fileName = widget.type == LegalPageType.privacy
        ? 'privacy-policy'
        : 'terms-of-service';
    final content = await rootBundle.loadString('privacy/$fileName.$lang.md');
    if (mounted) {
      setState(() => _markdown = content);
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.type == LegalPageType.privacy
        ? 'profile.privacy'.tr()
        : 'profile.terms'.tr();

    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        leading: BackOrHomeButton(key: keys.legal.backButton),
      ),
      // The page owns the scroll view so it attaches to the route's
      // PrimaryScrollController — that is what makes the iOS status bar tap
      // scroll back to the top.
      body: _markdown == null
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              child: ContentWidthConstraint(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    // Sans session, le profil est inaccessible : le réglage
                    // des rapports d'erreur se trouve ici (docs/LEDGER_*.md
                    // ISSUE-11), comme sur `/confidentialite` pour le site.
                    if (widget.type == LegalPageType.privacy) ...<Widget>[
                      AutoErrorReportsCard(key: keys.legal.autoReportsSwitch),
                      const SizedBox(height: 16),
                    ],
                    MarkdownContent(key: keys.legal.content, data: _markdown!),
                  ],
                ),
              ),
            ),
    );
  }
}
