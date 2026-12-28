"""Bind the full head to the portable grid and keep the interactive editor offline."""
import json
from pathlib import Path

def bagla(proje, veri, kalip):
    """ICT yüzünden oyun ızgarasına şekil farkını ve mimik bağlarını taşı."""
    import numpy as np
    from scipy.ndimage import gaussian_filter
    from scipy.spatial import cKDTree
    from anatomy import Anatomy, Ball

    v = proje.head()["V"]
    a = Anatomy(proje.ict())
    ref = a.ict["v"]
    g = np.asarray(kalip, float).reshape(128, 161, 3)
    d, i = cKDTree(ref[:11248]).query(g, 6)
    w = 1 / (.015 + d ** 2)
    fark = np.sum((v - ref)[i] * w[..., None], axis=2) / w.sum(2)[..., None]
    pay = np.clip((g[..., 1] + 14) / 6, 0, 1) * np.clip(2.5 - d[..., 0], 0, 1)
    g += gaussian_filter(fark * pay[..., None], (.56, .56, 0), mode="nearest")
    g[0] = g[0, 0]
    g[:, -1] = g[:, 0]
    bilgi = json.loads((veri / "pack.json").read_text())["arrays"]["skin.pos"]
    if bilgi["type"] != "f32" or bilgi["buf"] != "geo":
        raise ValueError("Beklenmeyen yüz paketi.")
    p = np.fromfile(veri / "geo.bin", "<f4", count=int(np.prod(bilgi["shape"])),
                    offset=bilgi["off"]).reshape(-1, 3)
    d, i = cKDTree(p).query(g, 4)
    w = 1 / (.01 + d ** 2)
    w = w / w.sum(2)[..., None] * np.clip(1.5 - d[:, :, :1], 0, 1)
    gozler = []
    for taraf in ("L", "R"):
        merkez = Ball(a, v, taraf).c + [0, 0, 1.15]
        y, x = np.unravel_index(np.linalg.norm(g - merkez, axis=2).argmin(), g.shape[:2])
        gozler.append([round(x / 160, 4), round(y / 127, 4), .032, .011])
    return dict(mesh=g.reshape(-1, 3).round(4).tolist(), eyes=sorted(gozler),
                ids=i.ravel().tolist(), weights=w.ravel().round(5).tolist())


def ekle(s, kod):
    for once, sonra in [
        ("this.ui.build(this);", "this.ui.build(this); kornerPanel(this);"),
        ("const ui = new UI(), view = new Viewer(ui);", kod + "\nconst ui = new UI(), view = new Viewer(ui);"),
        ("vec4 r = pt(s, 0);", """vec4 r = pt(s, 0);
  #if KIND==1
    vec3 second = pt(s, 1).xyz;
    if(distance(second, r.xyz) > max(.30, 8.*distance(second, pt(s, 2).xyz))){ drop(); return; }
  #endif"""),
        ("<head>", """<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob: data:; style-src 'unsafe-inline'; img-src blob: data:; connect-src blob: data:; worker-src blob:; base-uri 'none'; form-action 'none'">"""),
    ]:
        if s.count(once) != 1:
            raise ValueError("Desteklenmeyen görüntüleyici sürümü.")
        s = s.replace(once, sonra)
    return s


def render(project, root):
    import deliver
    from project import yaw_pitch
    import numpy as np

    src = Path(__file__).resolve().parents[1] / "src"
    points = json.loads((src / "template.json").read_text(encoding="utf-8"))["points"]
    grid = bagla(project, root / "page/data", points)
    with np.load(root / "work/points.npz") as points:
        grid["sparse"] = len(points["X"]) < 8000
    cams = project.cams()
    angles = [yaw_pitch(cams.row(i))[0] for i in range(len(cams))]
    grid["partial"] = min(angles) > -60 or max(angles) < 60
    panel = Path(__file__).with_name("panel.js").read_text(encoding="utf-8")
    encoder = (src / "format.js").read_text(encoding="utf-8").replace("export async", "async")
    panel = panel.replace("/*ENCODE*/", encoder)
    panel = panel.replace("null /*GRID*/", json.dumps(grid, separators=(",", ":"), allow_nan=False))
    return ekle(deliver.single(str(root / "page")), panel)
