# KFACE 1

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

Coordinates use the neutral ICT frame. X points to the person's left, Y up, Z forward. The eye midpoint is near (0, 360, 790). UV is (column/160, row/127). Row 0 is a collapsed crown, the last row is inside the collar. Columns 0 and 160 coincide. Column 80 faces forward. From each quad in row-major order use top left, bottom left, bottom right and then bottom right, top right, top left. Omit the second triangle along the crown. The reader creates its own normals and indices.

Reject absolute X above 1150, Y outside −2200…1650, Z outside −1100…1480, crown below 1300, bottom row above −1800, inconsistent crown or seam positions and horizontal or vertical edges longer than 400 units. Validate locally even when the file comes from a trusted source. Content safety and identity cannot be inferred from these bounds.
