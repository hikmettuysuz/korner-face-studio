"""Single-orbit input checks and eyebrow alignment."""
def engel(kontrol, kod):
    """Yalnız ikinci mimik kaydının yokluğunu kabul et. Diğer durma nedenlerini koru."""
    klip = kontrol["clips"]["c1"]
    hatalar = [h for h in kontrol["faults"] if h["weight"] >= 2]
    # Hızlı hareket yüzün iki profilini de algılamayı engelleyebilir.
    if any("blurred" in h["what"] for h in hatalar):
        return "Telefonu bir kulaktan öbürüne daha yavaş götür."
    for kayit in hatalar:
        hata = kayit["what"]
        if kayit["weight"] == 2 and hata == "no clip with expressions":
            continue
        if "is too dark" in hata or "burnt out" in hata:
            return "Yüzüne önden yumuşak ışık gelsin."
        if "not calm" in hata:
            return "Dudaklarını kapalı, başını ve bakışını sabit tut."
        if "face fills" in hata:
            return "Telefonu yüzüne yaklaşık 30 cm yaklaştır."
        if "side of the head" in hata or "goes round" in hata:
            return "Telefonu iki kulağını da ayrı ayrı görecek kadar yana götür."
        return "Kayıt uygun değil, yeni video çek."
    if not klip["seen"] or klip["role"] != "orbit":
        return "Yüzünü yaklaşık 30 cm uzaktan bir kulaktan öbürüne kadar çek."
    if (kod, len(hatalar)) not in ((0, 0), (3, 1)):
        return "Kontrol sonucu beklenenden farklı, yeni video çek."
    return None


KAS = {
    "R": [[70, 63, 105, 66, 107], [46, 53, 52, 65, 55]],
    "L": [[336, 296, 334, 293, 300], [285, 295, 282, 283, 276]],
}


def merkezler(alan, kafa):
    """Her iki sıranın arasındaki yolu videodan ölçülen kafanın doku alanına taşı."""
    import numpy as np
    from scipy.spatial import cKDTree

    konum = np.flatnonzero(alan.ok)
    agac = cKDTree(alan.pos.reshape(-1, 3)[konum])
    sonuc = {}
    for yan, sira in KAS.items():
        ucgen = kafa["mp_tri"][sira]
        pay = kafa["mp_bary"][sira]
        yer = (kafa["V"][ucgen] * pay[..., None]).sum(axis=2)
        uzaklik, i = agac.query(yer)
        if uzaklik.max() > 0.15:
            raise ValueError("Kaş noktaları tarama alanının dışında.")
        y, x = np.unravel_index(konum[i], alan.ok.shape)
        yol = np.stack((x, y), axis=-1).mean(axis=0)
        if not (np.diff(yol[:, 0]) > 0).all():
            raise ValueError("Kaş noktalarının sırası bozuk.")
        sonuc[yan] = yol
    return sonuc


def kas_alani(temel):
    """Kaynak aracı değiştirmeden yalnız kaşın arandığı bölgeyi değiştir."""
    class KasAlani(temel):
        def __init__(self, proje, ornek):
            super().__init__(proje, ornek)
            self.lm = merkezler(self, proje.head())
    return KasAlani



def multiple_faces(project):
    """Confirm low-confidence detections. Ingest always excludes suspect frames."""
    import cv2
    from mediapipe import Image, ImageFormat
    from mediapipe.tasks.python import BaseOptions, vision
    import detect
    t = project.track("c1")
    suspect = t["i"][t["faces"] > 1]
    if not len(suspect):
        return False
    options = vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=detect.FACE_MODEL), num_faces=2)
    with vision.FaceLandmarker.create_from_options(options) as model:
        for i in suspect:
            frame = cv2.imread(project.w("px", "c1", f"{i:05d}.jpg"))
            image = Image(image_format=ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            faces = model.detect(image).face_landmarks
            if len(faces) > 1 and distinct(*faces):
                return True
    return False


def distinct(a, b):
    # A single profile can yield two nearly concentric detections. Ingest
    # already drops the whole frame. Stop if they occupy distinct regions.
    def bounds(face):
        x, y = zip(*[(q.x, q.y) for q in face])
        return min(x), min(y), max(x), max(y)
    x, y, r, s = bounds(a)
    u, v, w, h = bounds(b)
    area = min((r-x)*(s-y), (w-u)*(h-v))
    overlap = max(0, min(r,w)-max(x,u))*max(0, min(s,h)-max(y,v))
    return area <= 0 or overlap < .9 * area
