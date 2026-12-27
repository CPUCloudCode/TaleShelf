package app.taleshelf.identity;

import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.authentication.Authenticator;
import org.keycloak.authentication.AuthenticatorUtil;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.credential.WebAuthnCredentialModel;

/**
 * Asks "Stay signed in?" after a passkey. The browser offers passkeys as soon as the sign-in form
 * opens and submits them without its checkbox, so the choice would be lost. Last step of the browser
 * flow: silent after a password, whose form has the checkbox, and when a signed-in person only
 * confirms who they are.
 */
public class RememberPasskeyFactory extends RememberLoginFactory {
  public static final String ID = "taleshelf-remember-passkey";
  private static final Authenticator STEP = new Step(RememberPasskeyFactory::signedInWithPasskey);

  private static boolean signedInWithPasskey(AuthenticationFlowContext context) {
    var login = context.getAuthenticationSession();
    return AuthenticatorUtil.getAuthnCredentials(login)
            .contains(WebAuthnCredentialModel.TYPE_PASSWORDLESS)
        && !AuthenticatorUtil.isForcedReauthentication(login);
  }

  @Override
  public String getId() {
    return ID;
  }

  @Override
  public Authenticator create(KeycloakSession session) {
    return STEP;
  }

  @Override
  public String getDisplayType() {
    return "Taleshelf: stay signed in after a passkey";
  }
}
