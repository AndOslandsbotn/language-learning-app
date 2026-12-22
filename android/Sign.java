import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.File;
import java.io.FileInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.List;

/** Signs the app file and checks the result: in.apk out.apk keystore password-file alias */
public class Sign {
  public static void main(String[] a) throws Exception {
    KeyStore keys = KeyStore.getInstance("PKCS12");
    char[] password = Files.readString(Path.of(a[3])).trim().toCharArray();
    try (FileInputStream in = new FileInputStream(a[2])) {
      keys.load(in, password);
    }
    PrivateKey key = (PrivateKey) keys.getKey(a[4], password);
    X509Certificate cert = (X509Certificate) keys.getCertificate(a[4]);
    ApkSigner.SignerConfig signer = new ApkSigner.SignerConfig.Builder("ainos", key, List.of(cert)).build();
    new ApkSigner.Builder(List.of(signer)).setInputApk(new File(a[0])).setOutputApk(new File(a[1])).build().sign();
    ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).build().verify();
    System.out.println("signature valid: " + r.isVerified() + ", v2: " + r.isVerifiedUsingV2Scheme() + ", v3: " + r.isVerifiedUsingV3Scheme());
    r.getErrors().forEach(System.out::println);
    if (!r.isVerified()) System.exit(1);
  }
}
