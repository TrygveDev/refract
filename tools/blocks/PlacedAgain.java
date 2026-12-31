package refract;

import java.lang.classfile.ClassFile;
import java.lang.constant.ClassDesc;
import java.lang.constant.ConstantDescs;
import java.lang.constant.MethodTypeDesc;
import java.lang.invoke.MethodHandles;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.Set;
import java.util.StringJoiner;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.IntPredicate;

/**
 * Asks a Minecraft client which block each of its items puts down, and of those blocks:
 *
 * - which take another of the same item where they stand, as a candle does: a click with their own item replaces them (`BlockBehaviour.canBeReplaced`) in one of their states at least, on one of its sides
 * - which turn to the side that is clicked, as amethyst does: another state for each of the six (`Block.getStateForPlacement`)
 * - which hang, with nothing but a block above them, and which stand, with nothing but one below (`BlockState.canSurvive`): one state of theirs that stays there is enough
 *
 * Usage: java -cp client.jar:libraries:classes refract.PlacedAgain out.json [mappings.txt]
 */
public class PlacedAgain {
    /** The state that stands in the world the game is asked about, at the heights and nowhere else that `at` says, and what is in the rest. */
    static Object there, air;
    static IntPredicate at = y -> true;
    static int light;

    /** What a `Level` answers there. */
    public static Object state(Object pos) {
        try {
            return at.test((Integer) BlockFacts.call(pos, "getY")) ? there : air;
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** What it says of the water there. */
    public static Object fluid(Object pos) {
        try {
            return BlockFacts.call(state(pos), "getFluidState");
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public static void main(String[] args) throws Exception {
        if (args.length > 1) BlockFacts.readMappings(Path.of(args[1]));
        BlockFacts.any(BlockFacts.find("net.minecraft.SharedConstants"), new String[] {"tryDetectVersion"});
        BlockFacts.withoutOldWorlds();
        BlockFacts.call(BlockFacts.find("net.minecraft.server.Bootstrap"), "bootStrap");
        // From 1.16 to 1.17.1 it is an error to ask for a tag before a world has said what is in it, so those are said to be empty, as they are by themselves in all others.
        for (String tags : new String[] {"StaticTags", "BlockTags", "FluidTags"}) {
            try {
                BlockFacts.any(BlockFacts.find("net.minecraft.tags." + tags), new String[] {"resetAllToEmpty", "resetToEmpty"});
            } catch (ClassNotFoundException e) { /* not in this game */ }
        }
        Files.writeString(Path.of(args[0]), dump());
        System.exit(0);
    }

    /** And how light it is. */
    public static int light() {
        return light;
    }

    static ClassDesc desc(Class<?> c) {
        return ClassDesc.ofDescriptor(c.descriptorString());
    }

    /** A `Level` that is nothing but `there`, made without its constructor. */
    static Object world() throws Exception {
        Class<?> level = BlockFacts.find("net.minecraft.world.level.Level");
        Class<?> pos = BlockFacts.find("net.minecraft.core.BlockPos");
        ClassDesc own = ClassDesc.of("refract.PlacedAgain");
        Object zero = BlockFacts.field(pos, null, "ZERO"), sky = BlockFacts.find("net.minecraft.world.level.LightLayer").getEnumConstants()[0];
        Method[] bright = {BlockFacts.method(level, "getRawBrightness", zero, 0), BlockFacts.method(level, "getBrightness", sky, zero)};
        byte[] made = ClassFile.of().build(ClassDesc.of("refract.World"), c -> {
            c.withSuperclass(desc(level)).withFlags(ClassFile.ACC_PUBLIC);
            for (String[] one : new String[][] {{"getBlockState", "state"}, {"getFluidState", "fluid"}}) {
                Method found = null;
                for (Method m : level.getDeclaredMethods()) {
                    if (m.getParameterCount() == 1 && m.getParameterTypes()[0] == pos && m.getName().equals(BlockFacts.inJar(level, one[0], pos))) found = m;
                }
                ClassDesc gives = desc(found.getReturnType());
                c.withMethodBody(found.getName(), MethodTypeDesc.of(gives, desc(pos)), ClassFile.ACC_PUBLIC, b -> b
                    .aload(1)
                    .invokestatic(own, one[1], MethodTypeDesc.of(ConstantDescs.CD_Object, ConstantDescs.CD_Object))
                    .checkcast(gives)
                    .areturn());
            }
            for (Method m : bright) {
                c.withMethodBody(m.getName(), MethodTypeDesc.of(ConstantDescs.CD_int, desc(m.getParameterTypes()[0]), desc(m.getParameterTypes()[1])), ClassFile.ACC_PUBLIC, b -> b
                    .invokestatic(own, "light", MethodTypeDesc.of(ConstantDescs.CD_int))
                    .ireturn());
            }
        });
        Class<?> world = MethodHandles.lookup().defineClass(made);
        Field f = Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe");
        f.setAccessible(true);
        return ((sun.misc.Unsafe) f.get(null)).allocateInstance(world);
    }

    /**
     * Whether one of `states` stays at `pos` with nothing but a stone at the heights `where` says, in the dark or in the light. What only goes on certain blocks doesn't: no world has said what is in the game's tags, so those are
     * empty.
     */
    static boolean stays(Iterable<?> states, Object world, Object pos, IntPredicate where) throws Exception {
        at = where;
        try {
            for (int bright : new int[] {15, 0}) {
                light = bright;
                for (Object state : states) {
                    if ((Boolean) BlockFacts.call(state, "canSurvive", world, pos)) return true;
                }
            }
            return false;
        } finally {
            at = y -> true;
        }
    }

    static Object make(Class<?> c, Object... given) throws Exception {
        for (Constructor<?> k : c.getDeclaredConstructors()) {
            if (k.getParameterCount() != given.length) continue;
            boolean fits = true;
            for (int i = 0; i < given.length; i++) {
                Class<?> t = k.getParameterTypes()[i];
                if (given[i] != null && !t.isPrimitive() && !t.isInstance(given[i])) fits = false;
            }
            if (!fits) continue;
            k.setAccessible(true);
            return k.newInstance(given);
        }
        throw new NoSuchMethodException(BlockFacts.name(c));
    }

    static String dump() throws Exception {
        Class<?> registries = BlockFacts.find("net.minecraft.core.registries.BuiltInRegistries", "net.minecraft.core.Registry");
        Object items = BlockFacts.field(registries, null, "ITEM"), blocks = BlockFacts.field(registries, null, "BLOCK");
        Class<?> placing = BlockFacts.find("net.minecraft.world.item.BlockItem"), context = BlockFacts.find("net.minecraft.world.item.context.BlockPlaceContext", "net.minecraft.world.item.BlockPlaceContext");
        Object pos = BlockFacts.field(BlockFacts.find("net.minecraft.core.BlockPos"), null, "ZERO");
        Object hand = BlockFacts.find("net.minecraft.world.InteractionHand").getEnumConstants()[0];
        Object[] sides = BlockFacts.find("net.minecraft.core.Direction").getEnumConstants();
        Class<?> hit = BlockFacts.find("net.minecraft.world.phys.BlockHitResult"), vec = BlockFacts.find("net.minecraft.world.phys.Vec3");
        Object world = world();
        Class<?> all = BlockFacts.find("net.minecraft.world.level.block.Blocks");
        Object stone = BlockFacts.call(BlockFacts.field(all, null, "STONE"), "defaultBlockState");
        air = BlockFacts.call(BlockFacts.field(all, null, "AIR"), "defaultBlockState");
        TreeMap<String, String> puts = new TreeMap<>();
        TreeSet<String> again = new TreeSet<>(), turns = new TreeSet<>(), hangs = new TreeSet<>(), stands = new TreeSet<>();
        for (Object item : (Iterable<?>) items) {
            if (!placing.isInstance(item)) continue;
            Object block = BlockFacts.call(item, "getBlock"), stack = BlockFacts.stack(item);
            String name = BlockFacts.quote(BlockFacts.key(blocks, block));
            puts.put(BlockFacts.quote(BlockFacts.key(items, item)), name);
            Iterable<?> states = (Iterable<?>) BlockFacts.call(BlockFacts.call(block, "getStateDefinition"), "getPossibleStates");
            there = stone;
            if (stays(states, world, pos, y -> y > 0)) hangs.add(name);
            if (stays(states, world, pos, y -> y < 0)) stands.add(name);
            // Nobody holds the item here, so what goes by where a player looks has no answer. That isn't the side of a click.
            Set<Object> ways = new HashSet<>();
            for (Object side : sides) {
                try {
                    ways.add(BlockFacts.call(block, "getStateForPlacement", make(context, world, null, hand, stack, make(hit, make(vec, 0.5, 0.5, 0.5), side, pos, false))));
                } catch (Exception e) {
                    ways.clear();
                    break;
                }
            }
            if (ways.size() == sides.length) turns.add(name);
            for (Object state : states) {
                there = state;
                for (Object side : sides) {
                    for (double y : new double[] {0.25, 0.75}) {
                        Object click = make(context, world, null, hand, stack, make(hit, make(vec, 0.5, y, 0.5), side, pos, false));
                        if ((Boolean) BlockFacts.call(state, "canBeReplaced", click)) again.add(name);
                    }
                }
            }
        }
        StringJoiner out = new StringJoiner(",", "{\"puts\":{", "}");
        puts.forEach((item, block) -> out.add(item + ":" + block));
        return out + ",\"again\":" + again + ",\"turns\":" + turns + ",\"hangs\":" + hangs + ",\"stands\":" + stands + "}\n";
    }
}
