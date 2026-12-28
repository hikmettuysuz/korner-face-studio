# KFACE

## Version 1 (legacy)

One little-endian file, exactly 2,482,988 bytes. No container, embedded code, camera fields, input metadata, URLs, archive, image decoder or dynamic counts. Reject unknown versions, lengths, reserved bits and trailing bytes before using geometry.

| Offset | Bytes | Contents |
| ---: | ---: | --- |
| 0 | 5 | ASCII KFACE |
| 5 | 1 | Version 1 |
| 6 | 2 | Zero |
| 8 | 3 | Approximate cheek sRGB, unsigned RGB8 |
| 11 | 1 | Zero |
| 12 | 123648 | 128 rows × 161 columns of signed int16 XYZ, 0.1 mm units |
| 123660 | 2359296 | 1024 × 768 sRGB RGB8, top row first |
| 2482956 | 32 | SHA-256 of all preceding bytes |

## Version 2

The file is exactly 2,483,012 bytes (standard) or 9,560,900 bytes (high). Integers are little-endian. Offsets 0–4, 8–10 and reserved byte 11 are unchanged. Authorize only the following values. A hairstyle ID is an enum, never a path.

| Offset | Bytes | Contents |
| ---: | ---: | --- |
| 5 | 1 | Version 2 |
| 6 | 1 | 0 standard or 1 high, must match total length |
| 7 | 1 | 0 bald, 1 buzz, 2 short, 3 side part, 4 wavy |
| 12 | 3 | Hair sRGB RGB8 |
| 15 | 1 | Hairline height in mm, 72…109 |
| 16 | 3 | Iris sRGB RGB8 |
| 19 | 1 | Zero |
| 20 | 8 | Image-left eye, four unsigned 16-bit integers |
| 28 | 8 | Image-right eye, same layout |
| 36 | 123648 | Same vertex order and scale as version 1 |
| 123684 | 2359296 or 9437184 | 1024 × 768 or 2048 × 1536 sRGB RGB8. Brows and beard are baked in |
| end − 32 | 32 | SHA-256 of all preceding bytes |

Eye fields are UV center X, Y, half width and half height multiplied by 10,000. X must be 3700…4800 on the image left and 5200…6300 on the right. Y is 3800…5300, half width 170…500 and half height 60…230. All limits are inclusive.

## Version 3

Use version byte 3 and the version 2 header, eye bounds, geometry and RGB resolution. Keep the eyebrows in the texture and omit the painted scalp. Approximate the skin underneath facial hair. Append three sRGB bytes for the beard and 512 × 384 unsigned bytes of beard opacity (0–255, top row first, same UVs as the head), then compute the 32-byte SHA-256 over all preceding bytes. Exact sizes are 2,679,623 or 9,757,511 bytes. A reader must reject any mismatch between version, resolution and size. An older reader should reject these files.

Version 0.3.1 writes 0 at offset 7 and [0, 0, 0, 88] at offsets 12–15. These are compatibility placeholders. The game validates the old fields but ignores them for rendering and uses the character’s current hair and color for all file versions. The beard mask can be replaced independently. Some visible stubble or shadows may remain in the base texture.

## Local settings

Korner-Lite.klook contains UTF-8 JSON with format KLOOK-LITE1, string fields style (0–4), hair and beardColor (#rrggbb), brow and beard (0–170). It is limited to 2 KiB. It is a preset for another preview in this app. The separate detailed viewer uses KLOOK1 with different controls. The game accepts only .kface files.

## All versions

Coordinates use the neutral ICT frame. X points to the person's left, Y up, Z forward. The eye midpoint is near (0, 360, 790). UV is (column/160, row/127). Row 0 is a collapsed crown, the last row is inside the collar. Columns 0 and 160 coincide. Column 80 faces forward. From each quad in row-major order use top left, bottom left, bottom right and then bottom right, top right, top left. Omit the second triangle along the crown. The reader creates its own normals and indices.

Reject absolute X above 1150, Y outside −2200…1650, Z outside −1100…1480, crown below 1300, bottom row above −1800, inconsistent crown or seam positions and horizontal or vertical edges longer than 400 units. Validate locally even when the file comes from a trusted source. Content safety and identity cannot be inferred from these bounds.
