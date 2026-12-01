"""
低模章鱼 BOSS：对照参考图 — 圆头 + 大白眼 + 八触须上卷 + 吸盘。
骨骼：Root / Body / Head / Tent_i_Base|Mid|Tip；动画 idle / swim / attack。
用法：
  blender --background --python scripts/blender/export_octopus_boss.py
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "models" / "island" / "octopus_boss.glb"

COL_BODY = (0.545, 0.239, 0.620, 1.0)
COL_HEAD = (0.627, 0.314, 0.722, 1.0)
COL_SUCK = (0.753, 0.439, 0.816, 1.0)
COL_EYE = (1.0, 1.0, 1.0, 1.0)
COL_PUPIL = (0.063, 0.063, 0.094, 1.0)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions):
        for b in list(block):
            block.remove(b)


def mat(name: str, rgba: tuple[float, float, float, float]):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = 1.0
    # Blender 4+/5：部分版本无 Specular，忽略即可
    try:
        bsdf.inputs["Specular IOR Level"].default_value = 0.05
    except Exception:
        pass
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


def set_flat(obj: bpy.types.Object) -> None:
    for poly in obj.data.polygons:
        poly.use_smooth = False


def add_icosphere(name: str, radius: float, subdivisions: int, location, material):
    bpy.ops.mesh.primitive_ico_sphere_add(
        radius=radius, subdivisions=subdivisions, location=location
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(material)
    set_flat(obj)
    return obj


def add_cone(name: str, r1: float, r2: float, depth: float, location, rotation, material):
    bpy.ops.mesh.primitive_cone_add(
        vertices=6,
        radius1=r1,
        radius2=r2,
        depth=depth,
        location=location,
        rotation=rotation,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(material)
    set_flat(obj)
    return obj


def add_uvsphere(name: str, radius: float, location, material, segments=8, rings=6):
    bpy.ops.mesh.primitive_uv_sphere_add(
        radius=radius, segments=segments, ring_count=rings, location=location
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(material)
    set_flat(obj)
    return obj


def parent_bone(
    obj: bpy.types.Object,
    arm: bpy.types.Object,
    bone: str,
    local_loc: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    obj.parent = arm
    obj.parent_type = "BONE"
    obj.parent_bone = bone
    # 必须在 parent 之后写入：骨空间偏移（Blender 骨轴向为 +Y）
    obj.location = local_loc


def parent_keep(child: bpy.types.Object, parent: bpy.types.Object) -> None:
    """保持世界坐标挂到网格父级（眼睛跟头走）"""
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


def build_armature() -> bpy.types.Object:
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm = bpy.context.active_object
    arm.name = "OctopusArmature"
    eb = arm.data.edit_bones
    root = eb[0]
    root.name = "Root"
    root.head = (0, 0, 0)
    root.tail = (0, 0, 0.8)

    body = eb.new("Body")
    body.head = (0, 0, 0.8)
    body.tail = (0, 0, 3.4)
    body.parent = root

    head = eb.new("Head")
    head.head = (0, 0, 3.4)
    head.tail = (0, 0, 5.6)
    head.parent = body

    for i in range(8):
        a = (i / 8.0) * math.pi * 2.0
        # 触须从身体底部向外、略上卷
        bx = math.cos(a) * 1.6
        by = math.sin(a) * 1.6
        b0 = eb.new(f"Tent{i}_Base")
        b0.head = (bx * 0.6, by * 0.6, 2.2)
        b0.tail = (bx * 1.8, by * 1.8, 1.4)
        b0.parent = body

        b1 = eb.new(f"Tent{i}_Mid")
        b1.head = b0.tail
        b1.tail = (bx * 3.1, by * 3.1, 0.7)
        b1.parent = b0
        b1.use_connect = True

        b2 = eb.new(f"Tent{i}_Tip")
        b2.head = b1.tail
        # 末端上卷
        b2.tail = (bx * 3.6, by * 3.6, 1.8)
        b2.parent = b1
        b2.use_connect = True

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def build_meshes(arm: bpy.types.Object) -> None:
    m_body = mat("OctoBody", COL_BODY)
    m_head = mat("OctoHead", COL_HEAD)
    m_suck = mat("OctoSuck", COL_SUCK)
    m_eye = mat("OctoEye", COL_EYE)
    m_pupil = mat("OctoPupil", COL_PUPIL)

    body = add_icosphere("BodyMesh", 2.55, 1, (0, 0, 0), m_body)
    body.scale = (1.15, 1.15, 0.9)
    bpy.ops.object.transform_apply(scale=True)
    parent_bone(body, arm, "Body", (0.0, -1.2, 0.0))

    head = add_icosphere("HeadMesh", 2.05, 1, (0, 0, 0), m_head)
    head.scale = (1.05, 1.05, 0.95)
    bpy.ops.object.transform_apply(scale=True)
    parent_bone(head, arm, "Head", (0.0, -1.0, 0.0))
    # 强制刷新头的世界矩阵，再挂眼睛
    bpy.context.view_layer.update()

    # 大白眼：世界坐标贴在头前方，再 keep-transform 挂到 HeadMesh
    for s, name in ((-1.0, "L"), (1.0, "R")):
        eye = add_uvsphere(f"Eye{name}", 0.62, (s * 0.95, -2.15, 5.15), m_eye, 8, 6)
        parent_keep(eye, head)
        pupil = add_uvsphere(f"Pupil{name}", 0.32, (s * 0.98, -2.55, 5.12), m_pupil, 6, 4)
        parent_keep(pupil, head)

    for i in range(8):
        for seg, bone, r1, r2, depth, yoff in (
            ("Base", f"Tent{i}_Base", 0.55, 0.38, 1.55, -0.75),
            ("Mid", f"Tent{i}_Mid", 0.38, 0.24, 1.55, -0.75),
            ("Tip", f"Tent{i}_Tip", 0.24, 0.08, 1.35, -0.65),
        ):
            tent = add_cone(
                f"Tent{i}_{seg}",
                r1,
                r2,
                depth,
                (0, 0, 0),
                (math.radians(90), 0, 0),
                m_body,
            )
            parent_bone(tent, arm, bone, (0.0, yoff, 0.0))

        for k, bone, offs in (
            (0, f"Tent{i}_Mid", (0.0, -0.3, 0.22)),
            (1, f"Tent{i}_Tip", (0.0, -0.2, 0.16)),
        ):
            suck = add_uvsphere(f"Suck{i}_{k}", 0.18, (0, 0, 0), m_suck, 6, 4)
            parent_bone(suck, arm, bone, offs)


def key_pose(arm: bpy.types.Object, frame: int, bone: str, euler_deg, loc=(0.0, 0.0, 0.0)) -> None:
    pb = arm.pose.bones[bone]
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = Euler(
        (math.radians(euler_deg[0]), math.radians(euler_deg[1]), math.radians(euler_deg[2])),
        "XYZ",
    )
    pb.location = Vector(loc)
    pb.keyframe_insert(data_path="rotation_euler", frame=frame)
    pb.keyframe_insert(data_path="location", frame=frame)


def make_action(arm: bpy.types.Object, name: str, build_fn) -> None:
    if arm.animation_data is None:
        arm.animation_data_create()
    action = bpy.data.actions.new(name=name)
    arm.animation_data.action = action
    build_fn(arm)
    # 推到 NLA，方便 glTF 导出多动作
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, action)
    arm.animation_data.action = None


def anim_idle(arm: bpy.types.Object) -> None:
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 48
    for fr, body_e, head_e, tent_amp in (
        (1, (0, 0, 0), (2, 0, 0), 8),
        (24, (0, 0, 0), (-2, 0, 0), -8),
        (48, (0, 0, 0), (2, 0, 0), 8),
    ):
        key_pose(arm, fr, "Body", body_e)
        key_pose(arm, fr, "Head", head_e)
        for i in range(8):
            phase = (i / 8.0) * 360.0
            a = tent_amp * math.sin(math.radians(phase + fr * 7))
            key_pose(arm, fr, f"Tent{i}_Base", (a * 0.4, 0, a * 0.2))
            key_pose(arm, fr, f"Tent{i}_Mid", (a * 0.7, 0, -a * 0.15))
            key_pose(arm, fr, f"Tent{i}_Tip", (-abs(a) * 0.9, 0, a * 0.1))


def anim_swim(arm: bpy.types.Object) -> None:
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 32
    for fr in (1, 16, 32):
        t = (fr - 1) / 31.0
        wave = math.sin(t * math.pi * 2)
        key_pose(arm, fr, "Body", (wave * 4, 0, wave * 3), (0, wave * 0.08, 0))
        key_pose(arm, fr, "Head", (-wave * 5, 0, 0))
        for i in range(8):
            phase = i * (math.pi / 4)
            w = math.sin(t * math.pi * 2 + phase) * 22
            key_pose(arm, fr, f"Tent{i}_Base", (w * 0.5, 0, w * 0.25))
            key_pose(arm, fr, f"Tent{i}_Mid", (w * 0.85, 0, -w * 0.2))
            key_pose(arm, fr, f"Tent{i}_Tip", (-abs(w) * 0.7, 0, w * 0.15))


def anim_attack(arm: bpy.types.Object) -> None:
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 24
    # 蓄力
    key_pose(arm, 1, "Body", (0, 0, 0))
    key_pose(arm, 1, "Head", (0, 0, 0))
    for i in range(8):
        key_pose(arm, 1, f"Tent{i}_Base", (10, 0, 0))
        key_pose(arm, 1, f"Tent{i}_Mid", (15, 0, 0))
        key_pose(arm, 1, f"Tent{i}_Tip", (8, 0, 0))
    # 甩击
    key_pose(arm, 10, "Body", (-8, 0, 0), (0, -0.15, 0))
    key_pose(arm, 10, "Head", (-12, 0, 0))
    for i in range(8):
        s = 1 if i % 2 == 0 else -1
        key_pose(arm, 10, f"Tent{i}_Base", (-35 * s, 0, 20 * s))
        key_pose(arm, 10, f"Tent{i}_Mid", (-40 * s, 0, 10 * s))
        key_pose(arm, 10, f"Tent{i}_Tip", (-25 * s, 0, 5 * s))
    # 回收
    key_pose(arm, 24, "Body", (0, 0, 0))
    key_pose(arm, 24, "Head", (0, 0, 0))
    for i in range(8):
        key_pose(arm, 24, f"Tent{i}_Base", (8, 0, 0))
        key_pose(arm, 24, f"Tent{i}_Mid", (10, 0, 0))
        key_pose(arm, 24, f"Tent{i}_Tip", (6, 0, 0))


def export_glb(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    # Blender 3.6+/4+/5 glTF 导出参数名略有差异，尽量兼容
    kwargs = dict(
        filepath=str(path),
        export_format="GLB",
        use_selection=False,
        export_animations=True,
        export_nla_strips=True,
        export_apply=False,
        export_yup=True,
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        # 旧参数回退
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            export_animations=True,
        )
    print(f"[octopus] exported {path} ({path.stat().st_size} bytes)")


def main() -> int:
    clear_scene()
    arm = build_armature()
    build_meshes(arm)

    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)

    make_action(arm, "idle", anim_idle)
    make_action(arm, "swim", anim_swim)
    make_action(arm, "attack", anim_attack)

    export_glb(OUT)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as e:
        print(f"[octopus] FAILED: {e}", file=sys.stderr)
        raise
