package app.ainos;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * The phone's browser opens this when signing in to WordRaven is done. It passes the address
 * on to the app as it was left, which also closes the browser's window on top of it.
 */
public class SignedInActivity extends Activity {
  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    startActivity(new Intent(this, MainActivity.class)
        .setData(getIntent().getData())
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
    finish();
  }
}
