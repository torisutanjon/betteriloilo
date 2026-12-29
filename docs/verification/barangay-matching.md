# Barangay matching

Release `2026-12-29.4`. Enacted lines, 2022 to 2026. Made by `node pipeline/match-report.ts`; how lines are placed is in [budget.md](../data-sources/budget.md#exception-totals-by-town-and-barangay).

## Hand check

An AI agent, not a person, read 131 one-barangay titles against the matched barangay on 2026-12-29, from an earlier set of 1,190 matches: all 56 with no marker, all 20 with coordinates outside it, and every 20th of the other 1,114 (55), in town name order then page order. 131 read, 0 wrong. A later review found hyphenated titles wrongly placed. The rule was then tightened, which only removed matches (3), leaving 1,187; the reading was not repeated. It is a sample, not an error rate for all lines. It checks the name against the title, not where the work is, and does not check lines left unplaced.

## Lines per bucket

| bucket | lines |
| --- | --- |
| one barangay | 1187 |
| several barangays | 150 |
| barangay not stated | 901 |
| all | 2238 |
| naming two towns, in no bucket | 1 |

## Towns

Pesos, added up by BetterIloilo.

| town | lines | one barangay | pesos, one | pesos, several | pesos, not stated |
| --- | --- | --- | --- | --- | --- |
| Ajuy | 59 | 85% | 1,309,719,000 | 120,517,000 | 35,300,000 |
| Alimodian | 61 | 69% | 1,069,714,000 | 110,000,000 | 602,914,000 |
| Anilao | 49 | 61% | 260,400,000 | 103,844,000 | 129,650,000 |
| Badiangan | 30 | 73% | 168,750,000 | 102,750,000 | 80,550,000 |
| Balasan | 42 | 86% | 272,569,000 | 5,000,000 | 145,300,000 |
| Banate | 30 | 60% | 91,000,000 | 0 | 189,069,000 |
| Barotac Nuevo | 31 | 35% | 85,138,000 | 134,800,000 | 627,207,000 |
| Barotac Viejo | 82 | 63% | 737,285,000 | 25,000,000 | 1,159,470,000 |
| Batad | 28 | 86% | 227,784,000 | 0 | 35,250,000 |
| Bingawan | 15 | 87% | 68,700,000 | 0 | 15,300,000 |
| Cabatuan | 46 | 57% | 123,381,000 | 86,000,000 | 821,000,000 |
| Calinog | 63 | 57% | 171,925,000 | 278,900,000 | 608,350,000 |
| Carles | 61 | 90% | 501,395,000 | 0 | 145,300,000 |
| City of Iloilo | 259 | 24% | 1,417,464,000 | 50,000,000 | 7,789,634,000 |
| City of Passi | 50 | 42% | 416,943,000 | 199,074,000 | 621,336,000 |
| Concepcion | 48 | 79% | 303,137,000 | 10,000,000 | 85,800,000 |
| Dingle | 17 | 24% | 65,000,000 | 15,000,000 | 122,500,000 |
| Dueñas | 27 | 26% | 90,000,000 | 10,000,000 | 963,819,000 |
| Dumangas | 50 | 48% | 373,707,000 | 15,000,000 | 805,210,000 |
| Estancia | 44 | 77% | 154,319,000 | 0 | 139,250,000 |
| Guimbal | 76 | 20% | 312,000,000 | 255,000,000 | 1,272,736,000 |
| Igbaras | 38 | 26% | 62,500,000 | 27,000,000 | 494,399,000 |
| Janiuay | 75 | 56% | 267,228,000 | 189,495,000 | 1,237,400,000 |
| Lambunao | 60 | 72% | 226,722,000 | 59,138,000 | 448,188,000 |
| Leganes | 34 | 65% | 601,150,000 | 74,569,000 | 135,925,000 |
| Lemery | 39 | 79% | 106,069,000 | 0 | 91,603,000 |
| Leon | 63 | 83% | 592,700,000 | 15,000,000 | 222,800,000 |
| Maasin | 56 | 52% | 153,400,000 | 68,275,000 | 879,800,000 |
| Miagao | 102 | 15% | 178,783,000 | 198,216,000 | 2,040,411,000 |
| Mina | 55 | 67% | 282,769,000 | 104,138,000 | 444,692,000 |
| New Lucena | 10 | 80% | 36,550,000 | 0 | 15,300,000 |
| Oton | 51 | 24% | 67,660,000 | 88,000,000 | 1,498,473,000 |
| Pavia | 34 | 41% | 147,200,000 | 15,000,000 | 506,576,000 |
| Pototan | 87 | 64% | 795,074,000 | 191,672,000 | 1,001,330,000 |
| San Dionisio | 30 | 73% | 230,000,000 | 15,000,000 | 85,250,000 |
| San Enrique | 21 | 29% | 90,050,000 | 25,000,000 | 596,900,000 |
| San Joaquin | 60 | 23% | 163,000,000 | 258,500,000 | 983,449,000 |
| San Miguel | 27 | 44% | 71,000,000 | 325,306,000 | 90,344,000 |
| San Rafael | 16 | 88% | 59,000,000 | 5,000,000 | 5,250,000 |
| Santa Barbara | 50 | 74% | 264,000,000 | 254,587,000 | 177,800,000 |
| Sara | 59 | 85% | 212,500,000 | 0 | 450,300,000 |
| Tigbauan | 55 | 45% | 211,000,000 | 140,000,000 | 904,982,000 |
| Tubungan | 30 | 30% | 41,000,000 | 42,000,000 | 331,831,000 |
| Zarraga | 18 | 39% | 40,500,000 | 68,000,000 | 145,800,000 |

## Coordinates outside the matched barangay

178 one-barangay lines have coordinates in the title; 20 fall outside the matched barangay, 0 have no shape to compare. Coordinates never place a line.

- 2026 Ajuy [Tanduyan] `gaa-2026-8ceffff2ff621a2c` Construction (Completion) of Multi-Purpose Building (Covered Court), Barangay Tanduyan, Ajuy, Iloilo (11.216871, 123.008314)
- 2026 Alimodian [Pianda-an Norte] `gaa-2026-54132bf9672fa76f` Construction of Multi-Purpose Building, Barangay Pianda-an Norte, Alimodian, Iloilo, 10.867981, 122.411850
- 2026 Balasan [Balanti-an] `gaa-2026-0596ff41f2af2d49` Construction (Completion) of Multi-Purpose Building, Dialysis Center, Barangay Balantian, Balasan, Iloilo (11.491626, 123.085433)
- 2026 Calinog [Caratagan] `gaa-2026-de35348822c5db98` Construction of Multi-Purpose Facility (Viewing Deck), Barangay Caratagan, Calinog, Iloilo (11.165538, 122.33183)
- 2026 Calinog [Manaripay] `gaa-2026-9a063c6d144d1a7b` Construction (Completion) of Multi-Purpose Building, Barangay Manaripay, Calinog, Iloilo (11.146389, 122.355000)
- 2026 Carles [Alipata] `gaa-2026-3baa2434b2024b19` Construction (Completion) of Multi-Purpose Building, Barangay Alipata, Carles, Iloilo (11.441361, 123.248681)
- 2026 City of Iloilo [Javellana] `gaa-2026-ba55f5170771558c` Construction (Completion) of Multi-Purpose Building, Brgy. Javellana, Iloilo City, Iloilo (10.718846, 122.564416)
- 2026 Dueñas [Poblacion C] `gaa-2026-79aed6d904684a41` Construction (Completion) of Multi-Purpose Building (Slaughterhouse), Barangay Poblacion C, Dueñas, Iloilo, 11.067778, 122.604722
- 2026 Dumangas [Lopez Jaena - Rizal] `gaa-2026-5fe4fdaadc9eeae2` Construction (Completion) of Multi-Purpose Building, Barangay Lopez Jaena - Rizal, Dumangas, Iloilo, 10.821752, 122.711749
- 2026 Janiuay [Aquino Nobleza East] `gaa-2026-0dfba5767fb0d401` Construction (Completion) of Multi-Purpose Building, Barangay Aquino Nobleza East, Janiuay, Iloilo (10.944100, 122.506800)
- 2026 Lambunao [Sagcup] `gaa-2026-bf0bbb96ac2caee8` Construction (Completion) of Multi-Purpose Building, Barangay Sagcup, Lambunao, Iloilo (11.117222, 122.421111)
- 2026 Lemery [Layogbato] `gaa-2026-409e165c498f004d` Construction (Completion) of Multi-Purpose Building (Covered Court) , Barangay Layogbato, Lemery, Iloilo (11.197491, 122.885353)
- 2026 Leon [Panginman] `gaa-2026-941b27505766bee2` Construction of Multi-Purpose Building, Barangay Panginman, Leon, Iloilo, 10.777911, 122.378897
- 2026 Maasin [Bagacay East] `gaa-2026-a4b8cf67f7209cba` Construction (Completion) of Multi-Purpose Building of Barangay Bagacay East, Maasin, Iloilo (10.888623, 122.449553)
- 2026 Maasin [Punong] `gaa-2026-20eafa776eae8ad0` Construction (Completion) of Multi-Purpose Building, Barangay Punong, Maasin, Iloilo (10.893875, 122.377115)
- 2026 Mina [Mina West] `gaa-2026-20f320a24d7527be` Construction (Completion) of Multi-Purpose Building, Barangay Mina West, Mina, Iloilo ( 10.919163, 122.573213)
- 2026 Pavia [Pandac] `gaa-2026-bff00db03045bea6` Construction of Multi-Purpose Building, Barangay Pandac, Pavia, Iloilo, 10.752119, 122.517817
- 2026 San Enrique [Poblacion Ilawod] `gaa-2026-f6041bd5fbb17f66` Construction of Multi-Purpose Building, Barangay Poblacion Ilawod, San Enrique, Iloilo, 11.071934, 122.655863
- 2026 Santa Barbara [Barangay Zone II] `gaa-2026-5c8f0dd3054eb414` Construction (Completion) of Multi-Purpose Building, Santa Barbara Municipal Building, Barangay Zone II, Santa Barbara, Iloilo, 10.827642, 122.531192
- 2026 Sara [Lanciola] `gaa-2026-b89880daeac454f3` Construction (Completion) of Multi-Purpose Building, Barangay Lanciola, Sara, Iloilo (11.252282, 123.043972)

## Near duplicates

Same year and title, different amount. Both are kept.

- 2024 `gaa-2024-4928d0d68715a1b0` 3,000,000 Construction  ( Completion )  of Multi - Purpose Building, Barangay Sto. Tomas, Barotac Viejo, Iloilo
- 2024 `gaa-2024-40fe509ee6a375b9` 2,000,000 Construction  ( Completion )  of Multipurpose Building , Brgy. Sto. Tomas, Barotac Viejo, Iloilo
- 2024 `gaa-2024-2027c84d82d868e3` 3,000,000 Construction  ( Completion )  of Multi - Purpose Building, Barangay Tacbuyan, Estancia, Iloilo
- 2024 `gaa-2024-11a8582121fb4855` 2,000,000 Construction  ( Completion )  of Multipurpose Building , Brgy. Tacbuyan, Estancia, Iloilo
- 2023 `gaa-2023-9ff84daf683dc2d9` 40,000,000 Construction / Improvement of Multi-Purpose Building, Janiuay, Iloilo
- 2023 `gaa-2023-3cccb882edbe8118` 15,000,000 Construction/Improvement of Multi-Purpose Building, Janiuay, Iloilo
- 2023 `gaa-2023-53f3e7b0db4920b2` 20,000,000 Construction / Improvement of Multi-Purpose Building Lambunao, Iloilo
- 2023 `gaa-2023-3c50116764fed46f` 5,000,000 Construction/Improvement of Multi-Purpose Building, Lambunao, Iloilo
- 2024 `gaa-2024-753ebcb468a1f9b2` 6,000,000 Construction of Multi - Purpose Building, Barangay Poblacion, Anilao, Iloilo
- 2024 `gaa-2024-a1cd24158a0f0d98` 15,000,000 Construction of Multi - Purpose Building, Brgy. Poblacion, Anilao, Iloilo
- 2023 `gaa-2023-4004dd1c2c11c039` 5,000,000 Construction of Multi - Purpose Building, Leon, Iloilo
- 2023 `gaa-2023-5d65c9f3d7afaa80` 20,000,000 Construction of Multi-Purpose Building, Leon, Iloilo

## Lines naming two towns

- 2026 Dumangas [Bolilao] `gaa-2026-1a91ab5aa617c1ce` Dumangas-Barotac Nuevo Diversion Road, Barangay Agcuyawan Calsada - Barangay Agcuyawan Pulo, Barotac Nuevo, Iloilo - Barangay Bolilao, Dumangas, Iloilo - Sta. 0 + 000 - Sta. 1 + 140

## Marked but not placed

A barangay is marked in the title, but the line is not placed in one.

- 2024 Ajuy `gaa-2024-816316971c3e19b8` Concreting of Brgy. Bairan FMR, Brgy. Bairan, Ajuy, Iloilo
- 2025 Alimodian `gaa-2025-ad285c4f480d2ef2` Construction of Aganan Flood Control Structure (Jaro-Aganan River), Barangay Bagumbayan, Alimodian, Iloilo
- 2024 Alimodian `gaa-2024-ad285c4f480d2ef2` Construction of Aganan Flood Control Structure (Jaro-Aganan River), Barangay Bagumbayan, Alimodian, Iloilo
- 2024 Alimodian `gaa-2024-bb502346499c8f2d` Rehabilitation of Roads with Slips, Slope Collapse and Landslide, Access Road from Junction National Road to Brgy.Cabunsaan Road Section, Alimodian, Iloilo
- 2023 Alimodian `gaa-2023-ad285c4f480d2ef2` Construction of Aganan Flood Control Structure (Jaro-Aganan River), Barangay Bagumbayan, Alimodian, Iloilo
- 2025 Anilao `gaa-2025-a589f9f453d43041` Construction of Road, Barangay Poblacion Culob-Balabag, Anilao, Iloilo
- 2025 Banate `gaa-2025-be10cb5231a3006e` Construction (Completion) of Road, Barangay Bubon, Banate, Iloilo
- 2025 Banate `gaa-2025-79ee643be36ec982` Construction (Completion) of Road, Barangay Talucdangan, Banate, Iloilo
- 2026 Barotac Nuevo `gaa-2026-422c39ddf8140ef0` Construction of Multi-Purpose Building, Barangay Poblacion Ilaya, Barotac Nuevo, Iloilo, 10.894900, 122.703200
- 2023 Barotac Nuevo `gaa-2023-daa6b6f0cb1f8bd5` Construction of Concrete Road in Brgy. Cabiluan, Barotac Nuevo, Iloilo
- 2025 Barotac Viejo `gaa-2025-15a6de7fb47c858a` Construction of Flood Control Structure, Barangay Poblacion Ilawod, Barotac Viejo, Iloilo
- 2025 Barotac Viejo `gaa-2025-999347a010c30131` Construction of Road, Barangay Puerto Prinsesa, Barotac Viejo, Iloilo
- 2024 Barotac Viejo `gaa-2024-15a6de7fb47c858a` Construction of Flood Control Structure, Barangay Poblacion Ilawod, Barotac Viejo, Iloilo
- 2023 Barotac Viejo `gaa-2023-aab691ea45f737bf` Construction of Flood Mitigation Structure, Barangay Poblacion Ilawod, Barotac Viejo, Iloilo
- 2022 Barotac Viejo `gaa-2022-78408dd5e52eeafe` Construction of Flood Control Structure, Barotac Viejo River, Sta. 4 + 314.6 - Sta. 3 + 528.6, Brgy. Poblacion Ilawod, Barotac Viejo, Iloilo
- 2024 Batad `gaa-2024-c6956ad65aba9380` Construction of Multipurpose Building, Brgy. Alinsulong, Batad, Iloilo
- 2026 Cabatuan `gaa-2026-70916b06312c5e1b` Construction (Completion) of Multi-Purpose Building, Barangay Guibungan Tigbauan, Cabatuan, Iloilo (10.867083, 122.51075)
- 2025 Calinog `gaa-2025-a7c747d4c49c648f` Construction of Multi-Purpose Building in Rizal St., Poblacion, Barangay Ilaya, Calinog, Iloilo
- 2024 Calinog `gaa-2024-f57d0ef795f4145e` Construction  ( Completion ) of Multi - Purpose Building of Barangay Camalogo, Calinog, Iloilo
- 2024 Calinog `gaa-2024-6c2a2417253a1a73` Construction  ( Completion )  of Multi - Purpose Building of Barangay Bo. Calinog, Calinog, Iloilo
- 2023 Calinog `gaa-2023-eb43c18579fa912c` Construction (Completion) of Multi-Purpose Building of Barangay Guibunyogan, Calinog, Iloilo
- 2022 Calinog `gaa-2022-2f861aadb8dc3881` Construction of Flood Control Structure along Jalaur River, Brgy. Delgado (Gamma Grande), Calinog, Iloilo
- 2026 City of Iloilo `gaa-2026-e648f36b4778161f` Construction/Completion of Multi-purpose Building/Evacuation Center in Brgy. Concepcion, City Proper, Iloilo City (10.693836, 122.579376)
- 2025 City of Iloilo `gaa-2025-401a27d19e127912` Construction of Flood Mitigation Structures along Calajunan Creek, Barangay Calajunan, Iloilo City
- 2024 City of Iloilo `gaa-2024-2cbae786bb8251e5` Construction of Multi - Purpose Building  ( Youth Center ) , Barangay Obrero, Lapuz District, Iloilo City
- 2024 City of Iloilo `gaa-2024-2255ffdbb07a82ae` Rehabilitation of Multi - Purpose Building, Brgy. Alalasan, Lapuz District, Iloilo City, Iloilo
- 2024 City of Iloilo `gaa-2024-395b559476edc3db` Installation of Signage - Warning, Advisory and Regulatory Signs, Pavement Markings, and Pedestrian Fencing along Mandurriao - Pakiad Road  ( S00084PN )  - K0006 + 511 - K0007 + 515, Barangay Calajunan, Iloilo City
- 2023 City of Iloilo `gaa-2023-4bb3f8d7d72d12be` Jibao-an Flyover, Brgy. Jibao-an Norte, Mandurriao, Iloilo City
- 2023 City of Iloilo `gaa-2023-0d50f2442755e7c8` Construction of Multipurpose Building, Brgy. Tanza Baybay, City Proper, Iloilo City
- 2023 City of Iloilo `gaa-2023-06a212a8d5aa1a75` Construction of Roads, Brgy. Sto Nino Sur, Arevalo, Iloilo City
- 2023 City of Iloilo `gaa-2023-80f4d9a279726965` Construction/Improvement of Multi-Purpose Bldg. (Pavilion) at Brgy. San Lorenzo, Lapuz, Iloilo City
- 2022 City of Iloilo `gaa-2022-4bb3f8d7d72d12be` Jibao-an Flyover, Brgy. Jibao-an Norte, Mandurriao, Iloilo City
- 2022 City of Iloilo `gaa-2022-575ed17fd74d438d` Construction of Multi-Purpose Building (Evacuation Facility), Barangay Esperanza, Iloilo City, Iloilo
- 2022 City of Iloilo `gaa-2022-5199eef31ab51031` Construction of Multi-Purpose Building, Brgy. Loboc, Iloilo City, Iloilo
- 2022 City of Iloilo `gaa-2022-5e72310ad8416f45` Construction of Multi-Purpose Building in Molo District, Barangay Molo, Iloilo City, Iloilo
- 2026 City of Passi `gaa-2026-08fe21ecbc4f7063` Construction of Multipurpose Building, Passi City College, Brgy. Bacunaran, Passi City, Iloilo
- 2025 City of Passi `gaa-2025-bd95a38526e2275c` Concreting of FMR at Brgy. Malapula to Bita-ogan, Sitio Libtog, Passi City, Iloilo
- 2025 City of Passi `gaa-2025-9a0e0cfe91191210` Concreting of Brgy. Mambiranan FMR, Brgy. Mambiranan, Passi City, Iloilo
- 2024 City of Passi `gaa-2024-0afb6cc1fd55347f` Construction of Flood Control Structure along Jalaur river in Barangay Poblacion, Passi City, Iloilo
- 2024 City of Passi `gaa-2024-a23224a9481de86c` Construction of Road, Barangay Bitaongan Mula Pula, Passi City, Iloilo
- 2022 Concepcion `gaa-2022-89e55c82e387e561` Brgy. Pololpi±a Port, Concepcion, Iloilo
- 2024 Dingle `gaa-2024-af0e40a332382a17` Construction of Road, Barangay Bangga Nani Moroboro, Dingle, Iloilo
- 2024 Dueñas `gaa-2024-f4de7800d3b0f3ce` Construction of Road, Barangay Taminia, Dueñas, Iloilo
- 2024 Dueñas `gaa-2024-2fe60bf160ba18d4` Construction of Multi - Purpose Building, Barangay Poblacion, Dueñas, Iloilo
- 2026 Dumangas `gaa-2026-890ed6660eee3ca9` Construction of Road, Barangay Paloc Bigcue, Dumangas, Iloilo - Sta. 0 + 000 -  Sta. 0 + 756.79
- 2025 Dumangas `gaa-2025-88b6abbc115323a0` Construction (Completion) of Multi-Purpose Building, Barangay Lopez Jaena, Dumangas, Iloilo
- 2022 Dumangas `gaa-2022-fa4dbcef22f0d716` Construction (Completion) of Multi-Purpose Building, Brgy. Poblacion, Dumangas, Iloilo
- 2025 Estancia `gaa-2025-bca5027ec296452d` Construction (Completion) of Multi-Purpose Building, Barangay Daan Banwa, Estancia, Iloilo
- 2022 Estancia `gaa-2022-7ab276353437a88f` Construction of Estancia Coast Guard Sub-Station, Barangay Poblacion, Zone 2, Estancia, Iloilo
- 2025 Guimbal `gaa-2025-d074218b7518d037` Construction of Tangyan River Flood Control Project (Phase 2), Brgy. Nitoan, Guimbal, Iloilo
- 2024 Guimbal `gaa-2024-d7fa3dd5848e9cfe` Construction of DPWH Iloilo 1st DEO Building, Barangay Patricion, Guimbal, Iloilo
- 2023 Guimbal `gaa-2023-4028d835e89639f7` Construction of Tangyan River Control Project, Barangay Nito-an, Guimbal, Iloilo
- 2025 Igbaras `gaa-2025-0a9338c9e997092b` Concreting of Brgy. Poblacion 6 to Brgy. Poblacion 4 FMR, Brgy. Poblacion 6 and   Brgy. Poblacion 4, Igbaras, Iloilo
- 2023 Janiuay `gaa-2023-f99f1c764d0b9144` Construction of Solar Water System, Brgy. Canauillian, Janiuay, Iloilo
- 2023 Janiuay `gaa-2023-dc40176f9eb40d38` Construction (Completion) of Multi-Purpose Building of Barangay Canauili, Janiuay, Iloilo
- 2023 Janiuay `gaa-2023-d84403f9bae25e37` Construction (Completion) of Multi-Purpose Building of Barangay Aquino Nobleza, Janiuay, Iloilo
- 2025 Lambunao `gaa-2025-0c3f0732e62b1b53` Construction of Road, Barangay Jayobo, Lambunao, Iloilo
- 2024 Lambunao `gaa-2024-141bbc60876151b0` Construction  ( Completion )  of Multi - Purpose Building of Barangay Jayobo, Lambunao, Iloilo
- 2023 Lambunao `gaa-2023-e7e9d177441a1532` Concreting of Barangay Road, Barangay Cunarom, Lambunao, Iloilo
- 2023 Lambunao `gaa-2023-9c6b42cbbffbabe6` Concreting of Barangay Road, Barangay Jayobo, Lambunao, Iloilo
- 2024 Leganes `gaa-2024-d5808fa428c3292c` Construction  ( Completion )  of Multi - Purpose Building, Barangay Leganes National High School, Leganes, Iloilo
- 2025 Lemery `gaa-2025-d7153377de69a9da` Construction (Completion) of Multi-Purpose Building, Barangay San Jose, Lemery, Iloilo
- 2024 Lemery `gaa-2024-64f56d81795f4a1e` Rehabilitation of Multi - Purpose Building, Lemery National High School, Barangay South East Zone, Lemery, Iloilo
- 2022 Lemery `gaa-2022-56df9837f654d480` Construction of Multi-Purpose Building, Brgy. Poblacion Northwest Zone, Lemery, Iloilo
- 2026 Maasin `gaa-2026-809ed85bfbe7a0cf` Construction (Completion) of Multi-Purpose Building of Barangay Mabriz, Maasin, Iloilo (10.889398, 122.430265)
- 2025 Maasin `gaa-2025-74b22092502c7816` Rehabilitation of Multi-Purpose Building, Barangay Mabriz, Maasin, Iloilo
- 2022 Maasin `gaa-2022-137cbddcee85242c` Construction (Completion) of Multi-Purpose Building, Barangay Sta Rita, Maasin, Iloilo
- 2025 Miagao `gaa-2025-d42d2871a748a5be` Construction of Road including Facilites, Barangay Guibuangan, Miagao, Iloilo
- 2024 Miagao `gaa-2024-7c434afc7368826a` Construction of Multi - Purpose Building  ( People's Center )  with Pavement, Barangay Poblacion, Miagao, Iloilo
- 2023 Miagao `gaa-2023-1a71b7146373168a` Construction of Multi-Purpose Building (People's Center) with Pavement, Barangay Poblacion, Miagao, Iloilo
- 2024 Oton `gaa-2024-27cdde2fc6fe1855` Concreting of Brgy. Sta Rita to Brgy. Sta Monica Road, Oton, Iloilo
- 2025 Pavia `gaa-2025-578cf518cf0531e7` Construction of Multi-Purpose Building, Barangay Poblacion, Pavia, Iloilo
- 2024 Pavia `gaa-2024-63f40338ee1192f8` Construction of Multi - Purpose Building, Barangay Poblacion  ( Pavia Legislative Building ) , Pavia, Iloilo
- 2026 Pototan `gaa-2026-47e6604914bb2ddf` Construction of Road, Barangay Agmanaphao, Mina to Barangay Cahaguikican, Pototan, Iloilo - Station 0+000 - Station 1+340
- 2026 Pototan `gaa-2026-988610f069a9d732` Construction (Completion) of Multi-Purpose Facility/Building, Barangay Parcon Ward, Pototan, Iloilo (10.942259, 122.637576)
- 2025 Pototan `gaa-2025-fb8e4afe951e1785` Construction of Multi-Purpose Building, Barangay F. Parcon Ward, Pototan, Iloilo
- 2025 Pototan `gaa-2025-6b5fb95bdbb55ead` Construction (Completion) of Multi-Purpose Building, Barangay Cahaguikican, Pototan, Iloilo
- 2024 Pototan `gaa-2024-e045417fda0adb69` Concreting of Brgy. Cahaguikican FMR, Brgy. Cahaguikican, Pototan, Iloilo
- 2023 Pototan `gaa-2023-cb38f8fe9bdb0cb3` Construction (Completion) of Multi-Purpose Building of Barangay San Jose, Pototan, Iloilo
- 2023 Pototan `gaa-2023-3778e5b0d8fa41f2` Construction (Completion) of Multi-Purpose Building of Barangay Iwa Ilawud, Pototan, Iloilo
- 2022 San Miguel `gaa-2022-756bb9743b08c190` Construction (Completion) of Multi-Purpose Facility, Brgy. Poblacion, San Miguel, Iloilo
- 2025 Santa Barbara `gaa-2025-55663ef446c91399` Rehabilitation of Multi-Purpose Building, Barangay Poblacion, Santa Barbara, Iloilo
- 2022 Santa Barbara `gaa-2022-e34dcd2ccf03717a` Construction (Completion) of Multi-Purpose Building, Brgy. Poblacion, Santa Barbara, Iloilo
- 2024 Tigbauan `gaa-2024-1b4c325aeffba220` Installation / Application of Signage and Pavement Markings along Iloilo - Antique Rd - K0021 + 353 - K0022 + 367, Barangay Poblacion, Tigbauan, Iloilo
- 2024 Tigbauan `gaa-2024-b8cc09dfd0aad921` Installation / Application of Signage and Pavement Markings along Tigbauan -  Cordova - Leon Jct Rd - K0023 +  (  - 827 )  - K0023 + 173, Barangay Poblacion, Tigbauan, Iloilo
- 2025 Zarraga `gaa-2025-bf6f7e440b4bfc32` Construction of Multi-Purpose Building, Barangay Poblacion, Zarraga, Iloilo
- 2025 Zarraga `gaa-2025-291761f007b276d2` Construction of Multi-Purpose Building (Municipal Public Market) at Barangay Poblacion Ilawod, Zarraga, Iloilo
- 2023 Zarraga `gaa-2023-f6f4a70ed6e6bfcc` Access Road leading to Airport, Bga Dama, Santa Barbara-Bga San Jose, Zarraga, Iloilo

## One barangay, no marker

- 2024 Ajuy [Pinantan Elizalde] `gaa-2024-0edbc6ff280ad6ff` Construction of Multipurpose Building, Pinantan Elizalde, Ajuy, Iloilo
- 2024 Alimodian [Pajo] `gaa-2024-728eef46fe4865e5` Construction of Multi - Purpose Building, Pajo, Alimodian, Iloilo
- 2023 Alimodian [Pianda-an Sur] `gaa-2023-b28c4e1b01fd2b2c` Construction of Multi-Purpose Building, Pianda-an Sur, Alimodian, Iloilo
- 2026 Anilao [Poblacion] `gaa-2026-e5738765d8e42f07` Construction of Municipal Evacuation Center, Poblacion, Anilao, Iloilo, 10.977521, 122.749970
- 2023 Balasan [Gimamanay] `gaa-2023-62a80a4dbed30621` Construction of Multi-Purpose Building, Gimamanay, Balasan, Iloilo
- 2023 Balasan [Poblacion Sur] `gaa-2023-2c52d944b8c3fdab` Construction (Completion) of Multi-Purpose Building, Balasan Central School, Poblacion Sur, Balasan, Iloilo
- 2022 Balasan [Pani-an] `gaa-2022-3faa8ab6214a3ccb` Construction of Multi-Purpose Building, Panian Ipil Elementary School, Panian, Balasan, Iloilo
- 2026 Barotac Viejo [General Luna] `gaa-2026-d838b84a38e7b21f` Concreting of Road for Sitio Dalandanon, General Luna, Barotac Viejo, Iloilo
- 2022 Barotac Viejo [Poblacion] `gaa-2022-9753427f7826925c` Construction of Multi-Purpose Building (Hall of Justice Building), Poblacion, Barotac Viejo, Iloilo
- 2022 Barotac Viejo [Poblacion] `gaa-2022-ec1b640fac02d2e5` Construction of Multi-Purpose Building (Hall of Justice), Poblacion, Barotac Viejo, Iloilo
- 2024 Batad [Cabagohan] `gaa-2024-3145f7868c01c12e` Completion of Multipurpose Building, Cabagohan, Batad, Iloilo
- 2024 Carles [Bancal] `gaa-2024-90f73f715414eae5` Construction  ( Completion )  of Multi - Purpose Building, Barangay Sitio Camendes, Bancal, Carles, Iloilo
- 2024 Carles [Poblacion] `gaa-2024-2957862ce2ccf2b9` Construction  ( Completion )  of Multipurpose Building, Carles Central School, Poblacion, Carles, Iloilo
- 2024 City of Iloilo [Dungon B] `gaa-2024-4c8ef96754133b2f` Construction of Flood Mitigation Structure along Dungon Creek, Dungon B, Iloilo City
- 2022 City of Iloilo [Balabago] `gaa-2022-6169bb11d216f318` Construction/Rehabilitation of road, Balabago, Iloilo City
- 2022 City of Iloilo [Lanit] `gaa-2022-d726df3002320f49` Construction of Road, Lanit, Iloilo City
- 2022 City of Iloilo [Cubay] `gaa-2022-896de3f342ed68b7` Construction/Rehabilitation of Road, Cubay, Iloilo City
- 2025 Dingle [Potolan] `gaa-2025-e35cdb3797d0ccf1` Construction of Road, Sitio Biri Gutao to Sitio Pulang Lupa, Potolan, Dingle, Iloilo
- 2024 Estancia [Bulaqueña] `gaa-2024-799643a714c33af2` Completion of Multipurpose Building, Bulaqueña, Estancia, Iloilo
- 2024 Estancia [Tacbuyan] `gaa-2024-0111ff51f3b21df5` Construction  ( Completion )  of Multipurpose Building,  Estancia National High School, Tacbuyan, Estancia, Iloilo
- 2022 Guimbal [Particion] `gaa-2022-765f4e8b17b390f9` Construction of Particion NHS Mpb With Pavement, Particion, Guimbal, Iloilo
- 2022 Igbaras [Alameda] `gaa-2022-13a6c185f98dd7a9` Construction of Alameda NHS Mpb With Pavement, Alameda, Igbaras, Iloilo
- 2024 Leganes [Poblacion] `gaa-2024-1a7c238ccc49ded4` Construction of Multi - Purpose Building, Poblacion, Leganes, Iloilo
- 2023 Leganes [Poblacion] `gaa-2023-e059c6e1581c499f` Construction (Completion) of Multi-Purpose Building, Poblacion (Saad Park), Leganes, Iloilo
- 2023 Lemery [Velasco] `gaa-2023-472dbc131ad8a99e` Construction of Multi-Purpose Building, Velasco, Lemery, Iloilo
- 2026 Leon [Poblacion] `gaa-2026-652f0c899df97343` Construction of Multi-Purpose Building (Government Center), Poblacion, Leon, Iloilo, 10.780944, 122.387186
- 2024 Leon [Poblacion] `gaa-2024-f9b05c4fe3a65515` Construction of Multi - Purpose Facility, Sitio Miac - ac, Poblacion, Leon, Iloilo
- 2024 Leon [Banagan] `gaa-2024-512a8372aa54c278` Construction of Multi - Purpose Building, Banagan, Leon, Iloilo
- 2024 Leon [Cawilihan] `gaa-2024-90ff97ba6fa21a79` Construction of Multi - Purpose Building, Cawilihan, Leon, Iloilo
- 2023 Leon [Poblacion] `gaa-2023-0ea563841792ecc0` Construction (Completion) of Multi-Purpose Building, Poblacion (Community Stage), Leon, Iloilo
- 2022 Miagao [Dawog] `gaa-2022-0f86200057bbca9d` Construction of Miranda ES Mpb With Pavement, Dawog, Miagao, Iloilo
- 2022 Miagao [Oyungan] `gaa-2022-647e11b4581cf766` Construction of Oyungan ES Mpb With Pavement, Oyungan, Miagao, Iloilo
- 2024 Oton [Poblacion South] `gaa-2024-8b48fd262c17379a` Installation / Application of Signage and Pavement Markings along Iloilo - Antique Rd - K0010 + 921 - K0011 + 926, Poblacion South, Oton, Iloilo
- 2024 Pavia [Purok I] `gaa-2024-cc84c3fe8df12c0b` Construction of Multi - Purpose Building  ( Classroom and Auditorium ) , Pavia National High School, Purok 1, Pavia, Iloilo
- 2024 Pavia [Cabugao Sur] `gaa-2024-4ef201214c4228eb` Construction  ( Compeltion )  of Multi - Purpose Building  ( Gymnasium ) , Cabugao - sur, Pavia, Iloilo
- 2024 Pavia [Cabugao Norte] `gaa-2024-0b0f71d1c9d34e23` Construction  ( Completion )  of Multi - Purpose Building  ( Gymnasium ) , Cabugao Norte, Pavia, Iloilo
- 2024 Pavia [Jibao-an] `gaa-2024-1fa01c4cdd958ec8` Construction  ( Completion )  of Multi - Purpose Building  ( Gymnasium ) , Jibao - an, Pavia, Iloilo
- 2024 Pavia [Ungka II] `gaa-2024-6bb0ca7e5f95132d` Construction  ( Completion )  of Multi - Purpose Building  ( Gymnasium ) , Ungka 2, Pavia, Iloilo
- 2025 Pototan [Guibuangan] `gaa-2025-a7d0bfcb0f41934b` Construction of Flood Control/Slope Protection along Suage River, Guibuangan, Pototan, Iloilo
- 2024 San Enrique [Poblacion Ilaya] `gaa-2024-6e7ebe316b9267f6` Construction of Multi - Purpose Building, Poblacion Ilaya, San Enrique, Iloilo  ( Phase 2 )
- 2022 San Joaquin [Purok 3] `gaa-2022-a10ee4c85e16f4d7` Rehabilitation of Multi-Purpose Building (Rural Health Unit), Purok 3 (Poblacion), San Joaquin, Iloilo
- 2024 Santa Barbara [Tagsing] `gaa-2024-b562e5b4be7d0858` Construction of Road, Tagsing, Sta. Barbara, Iloilo
- 2024 Santa Barbara [Duyanduyan] `gaa-2024-b5f23f1ecafaadcd` Construction of Multi - Purpose Building, Duyan - Duyan, Sta. Barbara, Iloilo
- 2024 Santa Barbara [Lanag] `gaa-2024-d88cfd9209571909` Construction  ( Completion )  of Multi - Purpose Building, Lanag, Sta. Barbara, Iloilo
- 2023 Santa Barbara [Guno] `gaa-2023-3d42e1f51abd4602` Construction of Multi-Purpose Building, Guno, Sta. Barbara, Iloilo
- 2023 Santa Barbara [Pungsod] `gaa-2023-4cd2f6ee09d44e28` Construction of Multi-Purpose Building, Pungsod, Sta. Barbara, Iloilo
- 2024 Sara [Arante] `gaa-2024-15ef57840da88a2a` Construction of Multipurpose Building, Arante, Sara, Iloilo
- 2024 Sara [Apologista] `gaa-2024-e33062b3bb55575f` Completion of Multipurpose Building, Apologista, Sara, Iloilo
- 2024 Sara [Aspera] `gaa-2024-f59af06c1aec408f` Completion of Multipurpose Building, Aspera, Sara, Iloilo
- 2024 Sara [Bakabak] `gaa-2024-4be1977efdced2c9` Completion of Multipurpose Building, Bakabak, Sara, Iloilo
- 2024 Sara [Lanciola] `gaa-2024-78d9406d04bd3ce6` Completion of Multipurpose Building, Lanciola, Sara, Iloilo
- 2024 Sara [Villahermosa] `gaa-2024-535306d7eb9c0b99` Completion of Multipurpose Building, Villahermosa, Sara, Iloilo
- 2023 Sara [Tady] `gaa-2023-b1506017ef62a82c` Construction of Multi-Purpose Building, Tady, Sara, Iloilo
- 2022 Tigbauan [Buenavista] `gaa-2022-3ac1f6286bc7838f` Construction of Buenavista ES Mpb with Pavement, Buenavista, Tigbauan, Iloilo
- 2022 Tigbauan [Dorong-an] `gaa-2022-1e878db9cfe60312` Construction of Dorong-An IS Mpb with Pavement, Dorong-An, Tigbauan, Iloilo
- 2022 Tubungan [Cadabdab] `gaa-2022-7e57705f4c9b98b3` Construction of Cadabdab ES Mpb with Pavement, Cadabdab, Tubungan, Iloilo
