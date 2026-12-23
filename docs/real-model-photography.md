# Owner photographs and model listings

Ten JPEGs and five PNGs supplied in `sample assets/real models` are copied unchanged into
`public/images/real-models`. Next Image serves optimized sizes. The originals
remain in the source folder. These are public product images, not customer
STL/OBJ uploads; those remain private in Supabase Storage.

The connected storefront uses `src/lib/real-models.ts` for seven inquiry listings:

| Model | Source photographs |
| --- | --- |
| Sculpture Controller Stand | WA0013 front, WA0016 side, WA0015 rear, WA0014 desk |
| Monkey Banana Hanger | WA0017 close view, WA0012 kitchen |
| Patterned Keychain Cases | WA0010 group, WA0011 opened blue case |
| Ripple Device Stand | copilot_image_1798024026302 front, 1798024082821 with laptop, 1798024113940 angle (all PNG) |
| Curious Cat Figure | copilot_image_1798024296810 red, 1798024648355 black (both PNG) |
| Twist Table Lamp | 675bcd6b-c3fa-40fc-8aaa-91706791332a (1).jpg |
| Fluted Glow Lamp | c58fb9c2-7ec8-4dad-8dfe-663b6614c307.jpg |

Names are descriptive working names. Materials, measured dimensions, prices,
stock quantities and exact case use have not been supplied. The listings show
**Request a price**, with a model-specific subject prefilled on the normal inquiry
form. Inquiries use the existing admin queue; no automated estimate is sent.
No color variants are inferred from controller props or from different case
patterns. The cat's red and black images are grouped as one design's gallery;
neither finish is treated as an in-stock SKU. Customer cart configuration rejects inquiry listings even when stock
validation is deferred. Their internal zero price is never offered as a price.

The exact six development seed listings are hidden from the public catalog
projection. No database products, stock, orders or historical records are
modified. Fixture mode retains its separate sample catalog for regression tests.
Connected database errors still fail rather than falling back to these listings.

When commercial details are confirmed, create a normal product in admin with
the matching slug above, upload and approve its photos, enter the measured
specifications and price, receive stock through inventory, then publish. A
published record with a matching slug takes precedence over the inquiry listing
automatically. Admin uploads continue to use Supabase `catalog-media` storage;
the initial static photo set does not appear in the admin upload library.

Homepage, editorial panels, collection banner, journal and About images now use
the real photographs and the existing actual printer image. Source files have
not been recolored or retouched. Gallery images use contain fitting so the
complete photographed model remains visible.
