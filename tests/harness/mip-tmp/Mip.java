// TRIAL, not for main. What a dot of a smaller copy costs in Java 8, by what is in it.
import java.util.Random;

public class Mip {
  static final float[] TABLE = new float[256];
  static final int[] FOUR = new int[4];
  static { for (int i = 0; i < 256; i++) TABLE[i] = (float) Math.pow(i / 255.0F, 2.2D); }
  static float d(int i) { return TABLE[i & 255]; }
  static int[][] copies(int levels, int width, int[][] of) {
    int[][] out = new int[levels + 1][]; out[0] = of[0];
    boolean clear = false;
    for (int i = 0; i < of[0].length; i++) if (of[0][i] >> 24 == 0) { clear = true; break; }
    for (int l = 1; l <= levels; l++) {
      int[] a = out[l - 1], b = new int[a.length >> 2]; int w = width >> l, h = b.length / w, w2 = w << 1;
      for (int x = 0; x < w; x++) for (int y = 0; y < h; y++) { int k = 2 * (x + y * w2); b[x + y * w] = mix(a[k], a[k + 1], a[k + w2], a[k + 1 + w2], clear); }
      out[l] = b;
    }
    return out;
  }
  static int mix(int a, int b, int c, int e, boolean clear) {
    if (!clear) return one(a, b, c, e, 24) << 24 | one(a, b, c, e, 16) << 16 | one(a, b, c, e, 8) << 8 | one(a, b, c, e, 0);
    FOUR[0] = a; FOUR[1] = b; FOUR[2] = c; FOUR[3] = e;
    float f = 0, g = 0, h = 0, i = 0;
    for (int n = 0; n < 4; n++) if (FOUR[n] >> 24 != 0) { f += d(FOUR[n] >> 24); g += d(FOUR[n] >> 16); h += d(FOUR[n] >> 8); i += d(FOUR[n]); }
    f /= 4; g /= 4; h /= 4; i /= 4;
    int p = (int) (Math.pow(f, 0.45454545454545453D) * 255.0D), q = (int) (Math.pow(g, 0.45454545454545453D) * 255.0D), r = (int) (Math.pow(h, 0.45454545454545453D) * 255.0D), s = (int) (Math.pow(i, 0.45454545454545453D) * 255.0D);
    if (p < 96) p = 0;
    return p << 24 | q << 16 | r << 8 | s;
  }
  static int one(int a, int b, int c, int e, int by) {
    float f = d(a >> by), g = d(b >> by), h = d(c >> by), i = d(e >> by);
    float r = (float) (double) (float) Math.pow((double) (f + g + h + i) * 0.25D, 0.45454545454545453D);
    return (int) (r * 255.0D);
  }
  interface Dot { int at(int i, Random r); }
  static int sum;
  static void time(String what, Dot dot) {
    Random r = new Random(1); int side = 64, many = 256;
    int[][] all = new int[many][side * side];
    for (int[] one : all) for (int i = 0; i < one.length; i++) one[i] = dot.at(i, r);
    long began = System.nanoTime();
    for (int[] one : all) sum += copies(4, side, new int[][] { one, null, null, null, null })[4][3];
    System.out.printf("%-60s %6.0f ns a dot%n", what, (System.nanoTime() - began) / (double) (many * side * side));
  }
  static void pow(double x) {
    long began = System.nanoTime(); double s = 0;
    for (int i = 0; i < 1000000; i++) s += Math.pow(x, 0.45454545454545453D);
    sum += (int) s;
    System.out.printf("pow(%s) %6.0f ns%n", x, (System.nanoTime() - began) / 1e6);
  }
  public static void main(String[] args) {
    System.out.println(System.getProperty("java.version") + " " + System.getProperty("java.vm.name"));
    for (int round = 1; round <= 2; round++) {
      System.out.println("round " + round);
      time("nothing in it", (i, r) -> 0);
      time("half of it nothing", (i, r) -> i % 64 < 32 ? 0 : 0xFF000000 | r.nextInt(0x1000000) | 0x010101);
      time("opaque, any color", (i, r) -> 0xFF000000 | r.nextInt(0x1000000) | 0x010101);
      time("opaque, any color, one dot is nothing", (i, r) -> i == 0 ? 0 : 0xFF000000 | r.nextInt(0x1000000) | 0x010101);
      time("opaque, no blue", (i, r) -> 0xFF000000 | r.nextInt(0x1000000) & 0xFFFF00 | 0x010100);
      time("opaque, black", (i, r) -> 0xFF000000);
      time("opaque, nearly black", (i, r) -> 0xFF010101);
      time("opaque, white", (i, r) -> 0xFFFFFFFF);
      for (double x : new double[] { 0, 1, 0.5, 0.3, 0.01, 0.00001 }) pow(x);
    }
    System.out.println(sum);
  }
}
