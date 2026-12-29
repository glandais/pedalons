import 'capture.dart';
import 'external_apps.dart' show consentLink;

/// The app's capture of « Brancher un assistant IA » (`ai-assistants`, ledger MCP-5): the consent
/// screen of an assistant, its request described by `answers.ts` (`ASSISTANT`).
Future<void> aiAssistants(HelpCapture capture) async {
  final viewer = await capture.signIn('viewer');
  await capture.open(
    viewer,
    consentLink(
      'https://claude.ai/oauth/mcp-oauth-client-metadata',
      'https://claude.ai/api/mcp/auth_callback',
      'openid profile read participate content',
    ),
  );
  await capture.modules.oauthConsent.waitUntilAsked();
  // From its top: who asks, and what. « Autoriser » is further down than a screen holds.
  await capture.shot('ai-assistants-consent');
}
