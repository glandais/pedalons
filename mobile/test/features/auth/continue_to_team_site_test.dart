import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/auth/presentation/widgets/continue_to_team_site.dart';

/// Seule une URL absolue `http`/`https` avec un hôte est proposée : l'app ne
/// lance pas un schéma arbitraire sur la foi d'un champ de réponse
/// (docs/LEDGER_*.md MOB-251).
void main() {
  Uri? uriOf(String url) =>
      teamSiteUri(CentralContinuationDto(siteName: 'Les Rouleurs', url: url));

  test('https et http (piles locale et e2e) sont acceptés', () {
    expect(
      uriOf('https://rouleurs.example/auth/central/start?x=1'),
      Uri.parse('https://rouleurs.example/auth/central/start?x=1'),
    );
    expect(
      uriOf('http://rouleurs.localhost:8090/'),
      Uri.parse('http://rouleurs.localhost:8090/'),
    );
  });

  test('tout autre schéma, une adresse relative ou vide sont refusés', () {
    expect(uriOf('javascript:alert(1)'), isNull);
    expect(uriOf('intent://rouleurs.example#Intent;end'), isNull);
    expect(uriOf('file:///etc/hosts'), isNull);
    expect(uriOf('/auth/central/start'), isNull);
    expect(uriOf('https:///sans-hote'), isNull);
    expect(uriOf(''), isNull);
    expect(uriOf('   '), isNull);
  });

  test('sans continuation, rien', () {
    expect(teamSiteUri(null), isNull);
  });

  test(
    'l\'indice `site` d\'un lien : un alias bien formé seulement (API-291)',
    () {
      expect(readSiteHint('alias:0kx2a3b4c5d6e'), 'alias:0kx2a3b4c5d6e');
      expect(readSiteHint(null), isNull);
      expect(readSiteHint(''), isNull);
      expect(readSiteHint('alias:0kx2'), isNull);
      expect(readSiteHint('https://evil.example'), isNull);
      expect(readSiteHint('pdl_0123456789abcdef'), isNull);
    },
  );

  test('chaque cas a son mode', () {
    expect(RestartOnSite.requestNew.mode, 'forgot');
    expect(RestartOnSite.signUp.mode, 'register');
    expect(RestartOnSite.signIn.mode, isNull);
  });
}
