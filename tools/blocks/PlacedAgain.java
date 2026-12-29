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
import java.util.StringJoiner;
import java.util.TreeMap;
import java.util.TreeSet;

/**
 * Asks a Minecraft client which block each of its items puts down, and which of those take another of the same item where they stand, as a
 * candle does: a click with their own item replaces them (`BlockBehaviour.canBeReplaced`) in one of their states at least, on one of its sides.
 *
 * Usage: java -cp client.jar:libraries:classes refract.PlacedAgain out.json [mappings.txt]
 */
public class PlacedAgain {
    /** The state that stands everywhere in the world the game is asked about. */
    static Object there;

    /** What a `Level` answers there. */
    public static Object state(Object pos) {
        return there;
    }

    public static void main(String[] args) throws Exception {
        if (args.length > 1) BlockFacts.readMappings(Path.of(args[1]));
        BlockFacts.any(BlockFacts.find("net.minecraft.SharedConstants"), new String[] {"tryDetectVersion"});
        BlockFacts.withoutOldWorlds();
        BlockFacts.call(BlockFacts.find("net.minecraft.server.Bootstrap"), "bootStrap");
        Files.writeString(Path.of(args[0]), dump());
        System.exit(0);
    }

    static ClassDesc desc(Class<?> c) {
        return ClassDesc.ofDescriptor(c.descriptorString());
    }

    /** A `Level` that is nothing but `there`, made without its constructor. */
    static Object world() throws Exception {
        Class<?> level = BlockFacts.find("net.minecraft.world.level.Level");
        Class<?> pos = BlockFacts.find("net.minecraft.core.BlockPos");
        Method get = null;
        for (Method m : level.getDeclaredMethods()) {
            if (m.getParameterCount() == 1 && m.getParameterTypes()[0] == pos && m.getName().equals(BlockFacts.inJar(level, "getBlockState", pos))) get = m;
        }
        Method found = get;
        byte[] made = ClassFile.of().build(ClassDesc.of("refract.World"), c -> c.withSuperclass(desc(level)).withFlags(ClassFile.ACC_PUBLIC)
            .withMethodBody(found.getName(), MethodTypeDesc.of(desc(found.getReturnType()), desc(pos)), ClassFile.ACC_PUBLIC, b -> b
                .aload(1)
                .invokestatic(ClassDesc.of("refract.PlacedAgain"), "state", MethodTypeDesc.of(ConstantDescs.CD_Object, ConstantDescs.CD_Object))
                .checkcast(desc(found.getReturnType()))
                .areturn()));
        Class<?> world = MethodHandles.lookup().defineClass(made);
        Field f = Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe");
        f.setAccessible(true);
        return ((sun.misc.Unsafe) f.get(null)).allocateInstance(world);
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
        TreeMap<String, String> puts = new TreeMap<>();
        TreeSet<String> again = new TreeSet<>();
        for (Object item : (Iterable<?>) items) {
            if (!placing.isInstance(item)) continue;
            Object block = BlockFacts.call(item, "getBlock"), stack = BlockFacts.stack(item);
            String name = BlockFacts.quote(BlockFacts.key(blocks, block));
            puts.put(BlockFacts.quote(BlockFacts.key(items, item)), name);
            for (Object state : (Iterable<?>) BlockFacts.call(BlockFacts.call(block, "getStateDefinition"), "getPossibleStates")) {
                there = state;
                for (Object side : sides) {
                    for (double y : new double[] {0.25, 0.75}) {
                        Object click = make(context, world, null, hand, stack, make(hit, make(vec, 0.5, y, 0.5), side, pos, false));
                        if ((Boolean) BlockFacts.call(state, "canBeReplaced", click)) again.add(name);
                    }
                }
            }
        }
        StringJoiner all = new StringJoiner(",", "{\"puts\":{", "},\"again\":[" + String.join(",", again) + "]}\n");
        puts.forEach((item, block) -> all.add(item + ":" + block));
        return all.toString();
    }
}
