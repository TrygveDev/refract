import java.io.InputStream;
import java.lang.classfile.*;
import java.lang.classfile.instruction.*;
import java.lang.constant.ClassDesc;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;

// Which numbers of `entity_event` each entity class acts on (`handleEntityEvent`), and which class it comes from:
//
//   java Events.java <client.jar> <Mojang's mappings, or -> <out.json>
public final class Events {
  static final Map<String, String> CLASSES = new HashMap<>();
  static final Set<String> HANDLERS = new HashSet<>();
  static String named(String s) { return CLASSES.getOrDefault(s, s); }
  static String internal(ClassDesc d) { String s = d.descriptorString(); return s.startsWith("L") ? s.substring(1, s.length() - 1) : s; }

  public static void main(String[] a) throws Exception {
    if (!a[1].equals("-")) {
      String owner = null;
      for (String line : Files.readAllLines(Path.of(a[1]))) {
        if (line.startsWith("#") || line.isBlank()) continue;
        int arrow = line.indexOf(" -> ");
        if (arrow < 0) continue;
        if (!line.startsWith(" ")) { owner = line.substring(arrow + 4, line.length() - 1).replace('.', '/'); CLASSES.put(owner, line.substring(0, arrow).replace('.', '/')); }
        else if (line.contains("handleEntityEvent(byte)")) HANDLERS.add(owner + "." + line.substring(arrow + 4).trim());
      }
    }
    Map<String, ClassModel> classes = new TreeMap<>();
    try (ZipFile zip = new ZipFile(a[0])) {
      for (ZipEntry e : Collections.list(zip.entries())) {
        String n = e.getName();
        if (!n.endsWith(".class") || n.contains("/") && !n.startsWith("net/minecraft/")) continue;
        try (InputStream in = zip.getInputStream(e)) { ClassModel m = ClassFile.of().parse(in.readAllBytes()); classes.put(m.thisClass().asInternalName(), m); }
      }
    }
    boolean old = a[1].equals("-") && !classes.containsKey("net/minecraft/world/entity/Entity");
    Map<String, String> types = old ? oldTypes(classes) : new TreeMap<>();
    String entity = null;
    Set<String> names = new HashSet<>();
    if (old) {
      // The class at the top of every entity.
      String c = types.get("creeper");
      while (c != null && classes.containsKey(c)) { entity = c; c = classes.get(c).superclass().map(s -> s.asInternalName()).orElse(null); }
      for (MethodModel m : classes.get(entity).methods()) if (m.methodType().equalsString("(B)V")) names.add(m.methodName().stringValue());
    }
    StringBuilder out = new StringBuilder("{\"entity\":\"" + entity + "\",\"names\":\"" + names + "\",\"types\":{");
    out.append(String.join(",", types.entrySet().stream().map(e -> "\"" + e.getKey() + "\":\"" + e.getValue() + "\"").toList())).append("},\"classes\":{");
    List<String> rows = new ArrayList<>();
    for (ClassModel c : classes.values()) {
      String self = c.thisClass().asInternalName();
      String parent = c.superclass().map(s -> s.asInternalName()).orElse("");
      List<String> events = new ArrayList<>();
      boolean has = false;
      for (MethodModel m : c.methods()) {
        String name = m.methodName().stringValue();
        if (!m.methodType().equalsString("(B)V")) continue;
        if (!(old ? names.contains(name) && under(classes, self, entity) : name.equals("handleEntityEvent") || HANDLERS.contains(self + "." + name))) continue;
        has = true;
        events.addAll(read(m));
      }
      rows.add("\"" + named(self) + "\":{\"parent\":\"" + named(parent) + "\"" + (has ? ",\"events\":{" + String.join(",", events) + "}" : "") + "}");
    }
    out.append(String.join(",\n", rows)).append("}}");
    Files.writeString(Path.of(a[2]), out.toString());
  }

  static boolean under(Map<String, ClassModel> classes, String c, String top) {
    while (c != null && classes.containsKey(c)) { if (c.equals(top)) return true; c = classes.get(c).superclass().map(s -> s.asInternalName()).orElse(null); }
    return false;
  }

  // What is compared with the number, and what is called or read before the next comparison.
  static List<String> read(MethodModel m) {
    Map<Integer, List<String>> cases = new TreeMap<>();
    CodeModel code = m.code().orElse(null);
    if (code == null) return List.of();
    Map<Label, List<Integer>> labels = new HashMap<>();
    List<Integer> now = new ArrayList<>();
    Integer last = null;
    boolean loaded = false;
    List<CodeElement> list = new ArrayList<>();
    for (CodeElement e : code) list.add(e);
    for (int n = 0; n < list.size(); n++) {
      CodeElement e = list.get(n);
      if (e instanceof LabelTarget t) { if (labels.containsKey(t.label())) now = labels.get(t.label()); continue; }
      if (e instanceof LoadInstruction l && l.slot() == 1) { loaded = true; last = null; continue; }
      if (e instanceof ConstantInstruction k && k.constantValue() instanceof Integer i && loaded) { last = i; loaded = false; continue; }
      if (e instanceof BranchInstruction b && last != null && (b.opcode() == Opcode.IF_ICMPNE || b.opcode() == Opcode.IF_ICMPEQ)) {
        cases.computeIfAbsent(last, x -> new ArrayList<>());
        if (b.opcode() == Opcode.IF_ICMPNE) now = new ArrayList<>(List.of(last)); else labels.computeIfAbsent(b.target(), x -> new ArrayList<>()).add(last);
        last = null; continue;
      }
      if (e instanceof BranchInstruction b && last != null && (b.opcode() == Opcode.IF_ICMPLT || b.opcode() == Opcode.IF_ICMPGT || b.opcode() == Opcode.IF_ICMPGE || b.opcode() == Opcode.IF_ICMPLE)) { cases.computeIfAbsent(last, x -> new ArrayList<>()).add(b.opcode().name()); last = null; continue; }
      if (e instanceof LookupSwitchInstruction s) { for (var c : s.cases()) { cases.computeIfAbsent(c.caseValue(), x -> new ArrayList<>()); labels.computeIfAbsent(c.target(), x -> new ArrayList<>()).add(c.caseValue()); } loaded = false; continue; }
      if (e instanceof TableSwitchInstruction s) { for (var c : s.cases()) { if (c.target().equals(s.defaultTarget())) continue; cases.computeIfAbsent(c.caseValue(), x -> new ArrayList<>()); labels.computeIfAbsent(c.target(), x -> new ArrayList<>()).add(c.caseValue()); } loaded = false; continue; }
      if (!(e instanceof Instruction)) continue;
      loaded = false;
      String what = switch (e) {
        case InvokeInstruction i -> (named(i.owner().asInternalName()) + "." + i.name().stringValue()).replaceAll("^.*/", "");
        case FieldInstruction f when f.opcode() == Opcode.GETSTATIC || f.opcode() == Opcode.PUTFIELD -> (named(f.owner().asInternalName()) + "." + f.name().stringValue()).replaceAll("^.*/", "") + (f.opcode() == Opcode.PUTFIELD ? "=" : "");
        case ConstantInstruction k -> String.valueOf(k.constantValue());
        default -> null;
      };
      if (what != null) for (int c : now) if (cases.containsKey(c) && cases.get(c).size() < 14) cases.get(c).add(what);
    }
    List<String> out = new ArrayList<>();
    for (var e : cases.entrySet()) out.add("\"" + e.getKey() + "\":\"" + String.join(" ", e.getValue()).replace("\\", "").replace("\"", "'") + "\"");
    return out;
  }

  // 1.8 to 1.13.2: the register of entities pairs a name with a class.
  static Map<String, String> oldTypes(Map<String, ClassModel> classes) {
    Map<String, String> best = new TreeMap<>();
    for (ClassModel c : classes.values()) for (MethodModel m : c.methods()) {
      CodeModel code = m.code().orElse(null);
      if (code == null) continue;
      Map<String, String> found = new TreeMap<>();
      String text = null, type = null;
      for (CodeElement e : code) {
        if (e instanceof ConstantInstruction k && k.constantValue() instanceof String s) { if (text == null) text = s; }
        else if (e instanceof ConstantInstruction k && k.constantValue() instanceof ClassDesc d) type = internal(d);
        else if (e instanceof InvokeInstruction i && i.opcode() == Opcode.INVOKESTATIC && text != null && type != null) { found.putIfAbsent(text.toLowerCase(Locale.ROOT), type); text = null; type = null; }
        else if (e instanceof InvokeInstruction i && i.opcode() == Opcode.INVOKESTATIC) { text = null; type = null; }
      }
      if (found.containsKey("creeper") && found.size() > best.size()) best = found;
    }
    return best;
  }
}
