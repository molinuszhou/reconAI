// Recon AI — Real-Screenshot-First 6-Page Illustrated Product Brochure Template (Typst 0.15)
// Shared across Traditional Chinese (HK), Simplified Chinese, and English editions.
// Zero AI concept renders: 100% authentic live platform screenshots + real Hong Kong field photos + live AI benchmark.

#let c-navy = rgb("#081224")
#let c-slate = rgb("#102342")
#let c-orange = rgb("#0382F9")   // Official Recon AI Electric Blue
#let c-amber = rgb("#38BDF8")    // Official Recon AI Signal Cyan
#let c-teal = rgb("#0284C7")     // Official Tech Azure
#let c-ice = rgb("#F4F8FC")
#let c-border = rgb("#D8E4F2")
#let c-ink = rgb("#0F1D33")
#let c-muted = rgb("#4E627C")

#let page-chrome(d, section-tag) = {
  grid(
    columns: (1fr, auto),
    align: (left + bottom, right + bottom),
    [
      #box(height: 16pt, baseline: 4pt, image("assets/reconai-horizontal-light.png", height: 16pt))
      #h(7pt)
      #text(size: 7.5pt, fill: c-border)[|]
      #h(7pt)
      #text(size: 7.5pt, fill: c-muted)[#d.header_sub]
    ],
    [
      #box(
        fill: c-navy,
        inset: (x: 7pt, y: 2.5pt),
        radius: 2pt,
        text(size: 7pt, weight: "bold", fill: white, tracking: 0.4pt)[#section-tag]
      )
    ]
  )
  v(4pt)
  line(length: 100%, stroke: 0.8pt + c-border)
  v(8pt)
}

#let page-footer-bar(d, page-str) = {
  v(1fr)
  line(length: 100%, stroke: 0.6pt + c-border)
  v(4pt)
  grid(
    columns: (1fr, auto),
    align: (left + horizon, right + horizon),
    text(size: 7pt, fill: c-muted)[#d.footer_left],
    text(size: 7.5pt, weight: "bold", fill: c-navy)[#page-str / 06]
  )
}

#let section-heading(num, title, lead) = {
  grid(
    columns: (auto, 1fr),
    column-gutter: 8pt,
    align: (left + horizon, left + horizon),
    rect(fill: c-orange, width: 3.5pt, height: 22pt, radius: 1pt),
    [
      #text(size: 7.5pt, weight: "bold", fill: c-orange, tracking: 0.8pt)[#num]
      #linebreak()
      #text(size: 15pt, weight: "bold", fill: c-navy)[#title]
    ]
  )
  v(3.5pt)
  text(size: 8.4pt, fill: c-muted)[#lead]
  v(7.5pt)
}

#let browser-frame(img-path, height-val, tag-text, cap-text, dark-bar: true) = {
  block(
    width: 100%,
    radius: 4.5pt,
    clip: true,
    stroke: 0.8pt + if dark-bar { rgb("#1E3A63") } else { c-border },
    fill: white,
  )[
    #block(
      width: 100%,
      fill: rgb("#0D1E38"),
      inset: (x: 6pt, y: 3pt),
    )[
      #grid(
        columns: (auto, 1fr, auto),
        column-gutter: 5pt,
        align: horizon,
        [
          #box(width: 4.5pt, height: 4.5pt, radius: 50%, fill: rgb("#EF4444"))
          #h(2.5pt)
          #box(width: 4.5pt, height: 4.5pt, radius: 50%, fill: rgb("#F59E0B"))
          #h(2.5pt)
          #box(width: 4.5pt, height: 4.5pt, radius: 50%, fill: rgb("#10B981"))
        ],
        text(size: 6.4pt, weight: "bold", fill: c-amber)[#tag-text],
        text(size: 6pt, fill: rgb("#9BB1C9"))[LIVE UI]
      )
    ]
    #if height-val == auto {
      image(img-path, width: 100%)
    } else {
      image(img-path, width: 100%, height: height-val, fit: "contain")
    }
    #block(width: 100%, fill: c-navy, inset: (x: 7.5pt, y: 4pt))[
      #text(size: 7pt, fill: rgb("#E2ECF5"))[#cap-text]
    ]
  ]
}

#let render-brochure(d) = {
  set document(title: d.meta_title, author: "Recon AI")
  set text(font: d.fonts, size: 8.5pt, fill: c-ink, lang: d.lang)
  set par(leading: 0.65em, spacing: 0.5em, justify: false)

  // =========================================================================
  // PAGE 1 — AUTHENTIC REAL-SCREENSHOT EDITORIAL COVER (ZERO AI ARTWORK)
  // =========================================================================
  page(
    paper: "a4",
    margin: 0pt,
    fill: c-navy,
    background: [
      // Real Hong Kong terraced concrete slope aerial photograph subtly blended under deep harbour slate
      #image("assets_opt/hk_slope_aerial_182a88c2.jpg", width: 100%, height: 100%, fit: "cover")
      #place(top + left, rect(
        width: 100%,
        height: 100%,
        fill: gradient.linear(
          angle: 165deg,
          c-navy.transparentize(4%),
          c-navy.transparentize(10%),
          c-slate.transparentize(14%),
          c-navy.transparentize(6%),
        )
      ))
    ],
  )[
    #block(width: 100%, inset: (x: 15mm, top: 10mm, bottom: 0mm))[
      // Top Brand & Edition Bar
      #grid(
        columns: (1fr, auto),
        align: (left + horizon, right + horizon),
        [
          #box(
            fill: white.transparentize(92%),
            stroke: 0.6pt + white.transparentize(78%),
            radius: 4pt,
            inset: (x: 8pt, y: 4pt),
          )[
            #box(height: 22pt, baseline: 6pt, image("assets/reconai-horizontal-dark.png", height: 22pt))
            #h(7pt)
            #text(size: 7.5pt, fill: c-amber, weight: "bold")[MVP v1.5]
          ]
        ],
        [
          #box(
            fill: c-orange,
            radius: 3pt,
            inset: (x: 9pt, y: 4pt),
            text(size: 7.6pt, weight: "bold", fill: white, tracking: 0.5pt)[#d.cover_edition_badge]
          )
        ]
      )

      #v(5.5mm)

      #text(size: 8.2pt, weight: "bold", fill: c-amber, tracking: 1.1pt)[#d.cover_eyebrow]
      #v(3.5pt)
      #text(size: 24pt, weight: "bold", fill: white)[#d.cover_title]
      #v(4pt)
      #rect(width: 42mm, height: 2.6pt, fill: c-orange, radius: 1pt)
      #v(4.5pt)
      #block(width: 168mm)[
        #set par(leading: 0.7em)
        #text(size: 9.2pt, fill: rgb("#DCE7F3"))[#d.cover_subtitle]
      ]

      #v(4.5mm)

      // CENTERPIECE REAL LIVE PLATFORM SHOWCASE (Exact 16:10 uncropped live UI!)
      #align(center, block(width: 126mm)[
        #browser-frame(
          "assets_opt/screen_flight.jpg",
          auto,
          d.cover_hero_tag,
          d.cover_hero_cap,
        )
      ])
      #v(5pt)
      #grid(
        columns: (1fr, 1fr),
        column-gutter: 7pt,
        browser-frame(
          "assets_opt/screen_review.jpg",
          auto,
          d.cover_sub1_tag,
          d.cover_sub1_cap,
        ),
        browser-frame(
          "assets_opt/screen_modeling.jpg",
          auto,
          d.cover_sub2_tag,
          d.cover_sub2_cap,
        )
      )
    ]

    #v(1fr)

    // Bottom 4-Pillar Architectural Strip
    #block(
      width: 100%,
      fill: rgb("#050D1A"),
      stroke: (top: 2pt + c-orange),
      inset: (x: 15mm, top: 7mm, bottom: 8mm),
    )[
      #grid(
        columns: (1fr, 1fr, 1fr, 1fr),
        column-gutter: 7pt,
        ..d.cover_pillars.map(p => block(
          fill: white.transparentize(94%),
          stroke: 0.5pt + white.transparentize(84%),
          radius: 3.5pt,
          inset: (x: 7pt, y: 5.5pt),
          width: 100%,
        )[
          #text(size: 6.6pt, weight: "bold", fill: c-amber, tracking: 0.5pt)[#p.tag]
          #v(1.5pt)
          #text(size: 8.3pt, weight: "bold", fill: white)[#p.title]
          #v(1.5pt)
          #text(size: 6.8pt, fill: rgb("#C2D0DF"))[#p.desc]
        ])
      )
      #v(5.5pt)
      #grid(
        columns: (1fr, auto),
        align: (left + horizon, right + horizon),
        text(size: 7.2pt, fill: rgb("#A6BCD3"))[#d.cover_footer_left],
        text(size: 7.2pt, weight: "bold", fill: c-amber)[#d.cover_footer_right]
      )
    ]
  ]

  // =========================================================================
  // PAGE 2 — PLATFORM OVERVIEW, REAL PORTFOLIO DASHBOARD & 6-STAGE LOOP
  // =========================================================================
  page(paper: "a4", margin: (x: 14mm, top: 11mm, bottom: 11mm))[
    #page-chrome(d, d.p2_tag)
    #section-heading("01", d.p2_title, d.p2_lead)

    // 4 Executive KPI Cards
    #grid(
      columns: (1fr, 1fr, 1fr, 1fr),
      column-gutter: 7pt,
      ..d.p2_kpis.map(k => block(
        fill: c-ice,
        stroke: (top: 2.5pt + rgb(k.accent), rest: 0.6pt + c-border),
        radius: 4pt,
        inset: (x: 8pt, y: 6.5pt),
        width: 100%,
      )[
        #text(size: 15.5pt, weight: "bold", fill: rgb(k.accent))[#k.value]
        #v(1.5pt)
        #text(size: 7.7pt, weight: "bold", fill: c-navy)[#k.label]
        #v(1.5pt)
        #text(size: 6.8pt, fill: c-muted)[#k.sub]
      ])
    )

    #v(7pt)

    // Hero REAL Portfolio Dashboard (exact 16:10 uncropped) + Real HK Slope Aerial Photo pair
    #grid(
      columns: (1.44fr, 0.56fr),
      column-gutter: 7pt,
      browser-frame(
        "assets_opt/screen_dashboard.jpg",
        auto,
        d.p2_dash_tag,
        d.p2_dash_caption,
      ),
      block(width: 100%, radius: 4.5pt, clip: true, stroke: 0.7pt + c-border, fill: c-navy)[
        #image("assets_opt/hk_slope_aerial_182a88c2.jpg", width: 100%, height: 79mm, fit: "cover")
        #block(width: 100%, fill: c-navy, inset: (x: 7pt, y: 4.5pt))[
          #text(size: 6.7pt, fill: rgb("#DCE7F3"))[#d.p2_photo_caption]
        ]
      ]
    )

    #v(8pt)

    // 2-Column Spread: Pain Points vs 6-Stage Closed Loop
    #grid(
      columns: (0.92fr, 1.08fr),
      column-gutter: 10pt,
      [
        #text(size: 9.6pt, weight: "bold", fill: c-navy)[#d.p2_pain_heading]
        #v(4pt)
        #for item in d.p2_pains [
          #block(
            width: 100%,
            fill: c-ice,
            stroke: (left: 2.5pt + c-orange),
            radius: (right: 3pt),
            inset: (x: 7.5pt, y: 6.5pt),
            below: 6pt,
          )[
            #text(size: 8.2pt, weight: "bold", fill: c-navy)[#item.title]
            #linebreak()
            #text(size: 7.4pt, fill: c-muted)[#item.body]
          ]
        ]
      ],
      [
        #text(size: 9.6pt, weight: "bold", fill: c-navy)[#d.p2_loop_heading]
        #v(4pt)
        #for step in d.p2_steps [
          #block(
            width: 100%,
            fill: white,
            stroke: 0.6pt + c-border,
            radius: 4pt,
            inset: (x: 7pt, y: 4.8pt),
            below: 4.5pt,
          )[
            #grid(
              columns: (19pt, 1fr),
              column-gutter: 6pt,
              align: (center + horizon, left + horizon),
              box(
                width: 18pt,
                height: 18pt,
                radius: 3pt,
                fill: rgb(step.color),
                align(center + horizon, text(size: 7.8pt, weight: "bold", fill: white)[#step.num])
              ),
              [
                #text(size: 8.1pt, weight: "bold", fill: c-navy)[#step.title]
                #linebreak()
                #text(size: 7.2pt, fill: c-muted)[#step.desc]
              ]
            )
          ]
        ]
      ]
    )

    #page-footer-bar(d, "02")
  ]

  // =========================================================================
  // PAGE 3 — RAPID 3D MODELING, CESIUMJS 3D PILOT & FIELD PILOT PWA (3 REAL SCREENS)
  // =========================================================================
  page(paper: "a4", margin: (x: 14mm, top: 11mm, bottom: 11mm))[
    #page-chrome(d, d.p3_tag)
    #section-heading("02", d.p3_title, d.p3_lead)

    // 3-Screen Real Live Showcase: Rapid 3D Modeling | CesiumJS Auto-Flight | Field Pilot PWA
    #grid(
      columns: (1fr, 1fr, 1fr),
      column-gutter: 6.5pt,
      browser-frame("assets_opt/screen_modeling.jpg", auto, d.p3_img1_tag, d.p3_img1_cap),
      browser-frame("assets_opt/screen_flight.jpg", auto, d.p3_img2_tag, d.p3_img2_cap),
      browser-frame("assets_opt/screen_field_pilot.jpg", auto, d.p3_img3_tag, d.p3_img3_cap),
    )

    #v(8pt)

    // 2x2 Deep Engineering Capability Cards
    #grid(
      columns: (1fr, 1fr),
      column-gutter: 8pt,
      row-gutter: 7pt,
      ..d.p3_cards.map(c => block(
        width: 100%,
        fill: c-ice,
        stroke: (top: 2.2pt + rgb(c.accent), rest: 0.6pt + c-border),
        radius: 4pt,
        inset: (x: 9pt, y: 7pt),
      )[
        #text(size: 7pt, weight: "bold", fill: rgb(c.accent), tracking: 0.5pt)[#c.badge]
        #v(1.5pt)
        #text(size: 9pt, weight: "bold", fill: c-navy)[#c.title]
        #v(3pt)
        #for b in c.bullets [
          #grid(
            columns: (7pt, 1fr),
            column-gutter: 3pt,
            text(size: 7.7pt, weight: "bold", fill: rgb(c.accent))[•],
            text(size: 7.6pt, fill: c-ink)[#b]
          )
          #v(1.5pt)
        ]
      ])
    )

    #v(8pt)

    // Technical Specs Band
    #block(
      width: 100%,
      fill: c-navy,
      radius: 5pt,
      inset: (x: 11pt, y: 8pt),
    )[
      #text(size: 8.5pt, weight: "bold", fill: c-amber)[#d.p3_spec_title]
      #v(5pt)
      #grid(
        columns: (1fr, 1fr, 1fr),
        column-gutter: 10pt,
        ..d.p3_specs.map(s => [
          #text(size: 7.4pt, weight: "bold", fill: white)[#s.k]
          #v(2pt)
          #text(size: 7.1pt, fill: rgb("#C8D6E5"))[#s.v]
        ])
      )
    ]

    #page-footer-bar(d, "03")
  ]

  // =========================================================================
  // PAGE 4 — TWO-STAGE VISION AI, REAL 5-DEFECT GALLERY & LIVE BENCHMARK
  // =========================================================================
  page(paper: "a4", margin: (x: 14mm, top: 11mm, bottom: 11mm))[
    #page-chrome(d, d.p4_tag)
    #section-heading("03", d.p4_title, d.p4_lead)

    // Two-Stage Pipeline Horizontal Diagram
    #grid(
      columns: (1fr, 10pt, 1fr, 10pt, 1fr, 10pt, 1fr),
      align: horizon,
      ..d.p4_pipeline.enumerate().map(((i, node)) => {
        let card = block(
          width: 100%,
          fill: rgb(node.bg),
          stroke: 0.7pt + rgb(node.border),
          radius: 4pt,
          inset: (x: 6.5pt, y: 5.5pt),
        )[
          #text(size: 6.8pt, weight: "bold", fill: rgb(node.accent))[#node.stage]
          #v(1.5pt)
          #text(size: 8pt, weight: "bold", fill: c-navy)[#node.title]
          #v(1.5pt)
          #text(size: 6.8pt, fill: c-muted)[#node.desc]
        ]
        if i < 3 { (card, align(center, text(size: 11pt, weight: "bold", fill: c-orange)[→])) } else { (card,) }
      }).flatten()
    )

    #v(8pt)

    // Real Hong Kong 5-Class Concrete Drainage Defect Photo Gallery
    #text(size: 9pt, weight: "bold", fill: c-navy)[#d.p4_gallery_title]
    #v(4pt)
    #grid(
      columns: (1fr, 1fr, 1fr, 1fr, 1fr),
      column-gutter: 5.5pt,
      ..d.p4_defects.map(df => block(
        width: 100%,
        radius: 4pt,
        clip: true,
        stroke: 0.6pt + c-border,
        fill: white,
      )[
        #image(df.img, width: 100%, height: 28mm, fit: "cover")
        #block(width: 100%, inset: (x: 5pt, y: 4.5pt))[
          #box(
            fill: rgb(df.color),
            radius: 2pt,
            inset: (x: 4pt, y: 1.2pt),
            text(size: 6.2pt, weight: "bold", fill: white)[#df.code]
          )
          #v(2pt)
          #text(size: 7.4pt, weight: "bold", fill: c-navy)[#df.name]
          #v(1pt)
          #text(size: 6.5pt, fill: c-muted)[#df.desc]
        ]
      ])
    )

    #v(8pt)

    // Real YOLOE-11s -> VLM Live Benchmark Proof + Technical Governance Cards
    #grid(
      columns: (1.32fr, 0.68fr),
      column-gutter: 9pt,
      block(radius: 4pt, clip: true, stroke: 0.7pt + c-border, fill: c-navy)[
        #image("assets_opt/yoloe11_vlm_benchmark.jpg", width: 100%, height: 87mm, fit: "contain")
        #block(width: 100%, fill: c-slate, inset: (x: 8pt, y: 5pt))[
          #text(size: 7.1pt, fill: rgb("#DCE7F3"))[#d.p4_bench_caption]
        ]
      ],
      [
        #for card in d.p4_side_cards [
          #block(
            width: 100%,
            fill: c-ice,
            stroke: (left: 2.5pt + rgb(card.color), rest: 0.5pt + c-border),
            radius: 3.5pt,
            inset: (x: 7.5pt, y: 7pt),
            below: 6.5pt,
          )[
            #text(size: 8.1pt, weight: "bold", fill: c-navy)[#card.title]
            #v(2pt)
            #text(size: 7.2pt, fill: c-ink)[#card.body]
          ]
        ]
      ]
    )

    #page-footer-bar(d, "04")
  ]

  // =========================================================================
  // PAGE 5 — RGE REVIEW WORKBENCH, APPENDIX B REPORT & COMPLIANCE
  // =========================================================================
  page(paper: "a4", margin: (x: 14mm, top: 11mm, bottom: 11mm))[
    #page-chrome(d, d.p5_tag)
    #section-heading("04", d.p5_title, d.p5_lead)

    // 2-Up Real UI Showcase: RGE Review Workbench & Geoguide 5 Appendix B Draft Compiler
    #grid(
      columns: (1fr, 1fr),
      column-gutter: 8pt,
      browser-frame("assets_opt/screen_review.jpg", auto, d.p5_img1_tag, d.p5_img1_cap),
      browser-frame("assets_opt/screen_reports.jpg", auto, d.p5_img2_tag, d.p5_img2_cap),
    )

    #v(8pt)

    // Traditional vs Recon AI Comparison Table
    #text(size: 9.2pt, weight: "bold", fill: c-navy)[#d.p5_table_title]
    #v(4pt)
    #table(
      columns: (0.85fr, 1.3fr, 1.55fr),
      inset: (x: 7pt, y: 5pt),
      stroke: 0.5pt + c-border,
      fill: (_, row) => if row == 0 { c-navy } else if calc.odd(row) { white } else { c-ice },
      table.header(
        text(size: 7.7pt, weight: "bold", fill: white)[#d.p5_th1],
        text(size: 7.7pt, weight: "bold", fill: rgb("#D0DCE8"))[#d.p5_th2],
        text(size: 7.7pt, weight: "bold", fill: c-amber)[#d.p5_th3],
      ),
      ..d.p5_rows.map(r => (
        text(size: 7.6pt, weight: "bold", fill: c-navy)[#r.dim],
        text(size: 7.4pt, fill: c-muted)[#r.trad],
        text(size: 7.4pt, fill: c-ink)[#r.recon],
      )).flatten()
    )

    #v(8pt)

    // Geoguide 5 & PDPO Compliance Governance Block
    #block(
      width: 100%,
      fill: rgb("#EFF7FF"),
      stroke: (left: 3.5pt + c-orange, rest: 0.6pt + rgb("#C5DFFA")),
      radius: 4pt,
      inset: (x: 10pt, y: 7.5pt),
    )[
      #text(size: 8.8pt, weight: "bold", fill: c-navy)[#d.p5_gov_title]
      #v(4pt)
      #grid(
        columns: (1fr, 1fr),
        column-gutter: 10pt,
        row-gutter: 4pt,
        ..d.p5_gov_items.map(g => [
          #text(size: 7.6pt, weight: "bold", fill: c-orange)[■ #g.k]
          #h(3pt)
          #text(size: 7.4pt, fill: c-ink)[#g.v]
        ])
      )
    ]

    #page-footer-bar(d, "05")
  ]

  // =========================================================================
  // PAGE 6 — DJI WPML MISSIONS, OPEN DATASETS FLYWHEEL, 4 FORMATS & AWS CLOUD
  // =========================================================================
  page(paper: "a4", margin: (x: 14mm, top: 11mm, bottom: 11mm))[
    #page-chrome(d, d.p6_tag)
    #section-heading("05", d.p6_title, d.p6_lead)

    // 2-Up Real Live Product Screenshots (replaces AI dock render!)
    #grid(
      columns: (1fr, 1fr),
      column-gutter: 8pt,
      browser-frame("assets_opt/screen_missions.jpg", auto, d.p6_img1_tag, d.p6_img1_cap),
      browser-frame("assets_opt/screen_datasets.jpg", auto, d.p6_img2_tag, d.p6_img2_cap),
    )

    #v(8pt)

    // 4 DJI Delivery Formats Strip
    #text(size: 9pt, weight: "bold", fill: c-navy)[#d.p6_formats_title]
    #v(4pt)
    #grid(
      columns: (1fr, 1fr, 1fr, 1fr),
      column-gutter: 6.5pt,
      ..d.p6_formats.map(f => block(
        width: 100%,
        fill: if f.active { rgb("#EBF5FF") } else { c-ice },
        stroke: (top: 2.5pt + rgb(f.color), rest: 0.6pt + c-border),
        radius: 4pt,
        inset: (x: 7.5pt, y: 7.5pt),
      )[
        #box(
          fill: rgb(f.color),
          radius: 2pt,
          inset: (x: 4.5pt, y: 1.5pt),
          text(size: 6.4pt, weight: "bold", fill: white)[#f.badge]
        )
        #v(3pt)
        #text(size: 8.2pt, weight: "bold", fill: c-navy)[#f.title]
        #v(2pt)
        #text(size: 7pt, fill: c-muted)[#f.desc]
      ])
    )

    #v(8pt)

    // AWS Docker Cloud & On-Premises Architecture Panel
    #block(
      width: 100%,
      fill: c-ice,
      stroke: 0.6pt + c-border,
      radius: 4.5pt,
      inset: (x: 10pt, y: 8pt),
    )[
      #grid(
        columns: (auto, 1fr),
        column-gutter: 7pt,
        align: horizon,
        box(fill: c-teal, radius: 2pt, inset: (x: 5pt, y: 1.8pt), text(size: 6.8pt, weight: "bold", fill: white)[AWS · DOCKER]),
        text(size: 8.8pt, weight: "bold", fill: c-navy)[#d.p6_aws_title]
      )
      #v(4.5pt)
      #grid(
        columns: (1fr, 1fr, 1fr),
        column-gutter: 8pt,
        ..d.p6_aws_cols.map(col => [
          #text(size: 7.6pt, weight: "bold", fill: c-teal)[#col.h]
          #v(1.5pt)
          #text(size: 7.1pt, fill: c-ink)[#col.b]
        ])
      )
    ]

    #v(8pt)

    // Back-Cover Executive Pilot & Contact Card
    #block(
      width: 100%,
      fill: c-navy,
      stroke: (top: 3pt + c-orange),
      radius: 5pt,
      inset: (x: 12pt, y: 10pt),
    )[
      #grid(
        columns: (1.2fr, 0.8fr),
        column-gutter: 12pt,
        align: (left + horizon, left + horizon),
        [
          #box(height: 20pt, baseline: 5pt, image("assets/reconai-horizontal-dark.png", height: 20pt))
          #h(8pt)
          #text(size: 8pt, fill: c-amber, weight: "bold")[#d.p6_cta_badge]
          #v(4pt)
          #text(size: 8pt, fill: rgb("#DCE7F3"))[#d.p6_cta_body]
          #v(4pt)
          #text(size: 7.2pt, fill: rgb("#A6BCD3"))[#d.p6_targets]
        ],
        [
          #block(
            width: 100%,
            fill: white.transparentize(92%),
            stroke: 0.6pt + white.transparentize(78%),
            radius: 4pt,
            inset: (x: 9pt, y: 7pt),
          )[
            #text(size: 7.8pt, weight: "bold", fill: c-amber)[#d.p6_contact_title]
            #v(3pt)
            #for line in d.p6_contact_lines [
              #text(size: 7.2pt, fill: white)[#line]
              #v(1.5pt)
            ]
          ]
        ]
      )
    ]

    #page-footer-bar(d, "06")
  ]
}
