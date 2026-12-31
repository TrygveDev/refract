package refract;

import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.StringJoiner;

/**
 * Asks a Minecraft client which of its blocks do something by themselves, by the methods their classes have of their own: { block: { method: the class that has it } },
 * with how slippery a block is, and how fast one walks and how high one jumps on it, where that isn't as on stone.
 *
 * Usage: java -cp client.jar:libraries:classes refract.Does out.json [mappings.txt]
 */
public class Does {
    /**
     * Each by all the names it has had: a player or a thing in it, on it and landing on it, what it does while somebody is near, a hit, a click, what flies into it, and what a dig of it does. An entity is moved by the
     * game it belongs to, and a client moves its own player and whatever lies, floats or flies about, so all of these run there.
     */
    static final String[][] WHAT = {
        {"entityInside"}, {"stepOn"}, {"fallOn"}, {"updateEntityAfterFallOn", "updateEntityMovementAfterFallOn"}, {"animateTick"}, {"attack"}, {"use", "useWithoutItem", "useItemOn"}, {"onProjectileHit"},
        {"playerWillDestroy"}, {"destroy"}, {"spawnDestroyParticles"}
    };

    public static void main(String[] args) throws Exception {
        if (args.length > 1) BlockFacts.readMappings(Path.of(args[1]));
        BlockFacts.any(BlockFacts.find("net.minecraft.SharedConstants"), new String[] {"tryDetectVersion"});
        BlockFacts.withoutOldWorlds();
        BlockFacts.call(BlockFacts.find("net.minecraft.server.Bootstrap"), "bootStrap");
        Files.writeString(Path.of(args[0]), dump());
        System.exit(0);
    }

    /** The class at or above `block` that has a method called `name` of its own, or null if only what every block has is there. */
    static String owner(Class<?> block, String name) {
        for (Class<?> k = block; k != null; k = k.getSuperclass()) {
            String simple = BlockFacts.name(k).replaceFirst(".*[.]", "");
            if (simple.equals("Block") || simple.equals("BlockBehaviour")) return null;
            for (Method m : k.getDeclaredMethods()) {
                if (!m.isBridge() && m.getName().equals(BlockFacts.inJar(k, name, m.getParameterTypes()))) return simple;
            }
        }
        return null;
    }

    static String dump() throws Exception {
        Object blocks = BlockFacts.field(BlockFacts.find("net.minecraft.core.registries.BuiltInRegistries", "net.minecraft.core.Registry"), null, "BLOCK");
        StringJoiner out = new StringJoiner(",\n", "{\n", "\n}\n");
        for (Object block : (Iterable<?>) blocks) {
            StringJoiner its = new StringJoiner(", ", "{", "}").setEmptyValue("");
            for (String[] names : WHAT) {
                for (String name : names) {
                    String owner = owner(block.getClass(), name);
                    if (owner == null) continue;
                    its.add(BlockFacts.quote(names[0]) + ": " + BlockFacts.quote(owner));
                    break;
                }
            }
            for (String[] how : new String[][] {{"getFriction", "0.6"}, {"getSpeedFactor", "1"}, {"getJumpFactor", "1"}}) {
                Object is = BlockFacts.any(block, new String[] {how[0]});
                if (is == null) continue;
                String number = BlockFacts.number(((Number) is).doubleValue());
                if (!number.equals(how[1])) its.add(BlockFacts.quote(how[0].substring(3).replace("Factor", "").toLowerCase()) + ": " + number);
            }
            if (its.length() > 0) out.add("  " + BlockFacts.quote(BlockFacts.key(blocks, block)) + ": " + its);
        }
        return out.toString();
    }
}
