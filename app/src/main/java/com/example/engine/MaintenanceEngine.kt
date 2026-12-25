package com.example.engine

import com.example.model.GuidePhase
import com.example.model.GuideStep
import com.example.model.PmFrequency
import com.example.model.PmTask
import com.example.model.RepairProcedure
import com.example.model.ToolkitItem

/**
 * Hardware Maintenance, Repairing & Installation Engine:
 * Complete field manual covering ANY indoor or outdoor LED video wall,
 * step-by-step repair procedures, dynamic PM scheduler, and technician toolkit.
 */
object MaintenanceEngine {

    val indoorInstallPhases: List<GuidePhase> = listOf(
        GuidePhase(
            id = "in_p1",
            phaseNumber = 1,
            title = "Site Survey & Power Planning",
            durationLabel = "1–2 hrs",
            environmentTag = "Indoor",
            safetyNote = "Confirm wall structural load capacity before drilling anchors (typical indoor wall: 24–30 kg/m²).",
            tools = listOf("Laser Distance Meter", "Stud/Rebar Finder", "Clamp Meter", "Voltage Tester"),
            steps = listOf(
                GuideStep("in_p1_s1", "Measure wall clearance & viewing distance", "Confirm width, height, ceiling clearance, and service access side (front magnetic vs rear corridor)."),
                GuideStep("in_p1_s2", "Verify AC power source & earth", "Dedicated MCB circuit(s) + clean earth pit (< 2.0Ω) located near the wall edge.", specValue = "N–E < 2.0V AC"),
                GuideStep("in_p1_s3", "Confirm ventilation & HVAC", "Allow minimum 10–15 cm rear heat escape gap or front-ventilated bezel trim.", specValue = "Ambient ≤ 40°C"),
            ),
        ),
        GuidePhase(
            id = "in_p2",
            phaseNumber = 2,
            title = "Sub-Structure / Frame Alignment",
            durationLabel = "3–5 hrs",
            environmentTag = "Indoor",
            tools = listOf("Cross-Line Laser Level", "Impact Drill", "Torque Wrench", "Shim Plates"),
            steps = listOf(
                GuideStep("in_p2_s1", "Mark laser horizontal datum line", "Project a continuous laser reference line across the bottom rail; verify floor slope before anchoring.", specValue = "Tolerance ±1.0 mm"),
                GuideStep("in_p2_s2", "Anchor MS / Al 6063 horizontal rails", "Install steel expansion anchors (M8/M10) into concrete/structural studs only—never bare drywall.", criticalTip = "Use stainless/metal shims behind brackets to make the frame laser-flat vertically & horizontally."),
                GuideStep("in_p2_s3", "Bond frame to earth ground", "Attach braided copper earthing strap from metal frame back to DB earth bar."),
            ),
        ),
        GuidePhase(
            id = "in_p3",
            phaseNumber = 3,
            title = "Cabinet Mounting (Bottom-Up)",
            durationLabel = "2–4 hrs",
            environmentTag = "Indoor",
            safetyNote = "Always build from the CENTER of the bottom row outward to keep weight symmetric and seams flush.",
            tools = listOf("Hex Key Set (M5/M6/M8)", "Rubber Mallet", "Spirit Level"),
            steps = listOf(
                GuideStep("in_p3_s1", "Install bottom row cabinets first", "Verify every seam with a straightedge; adjust leveling feet before locking neighboring cabinets."),
                GuideStep("in_p3_s2", "Stack upper rows & tighten side locks", "Tighten X/Y/Z alignment bolts gradually — over-torquing one corner bows adjacent seams."),
                GuideStep("in_p3_s3", "Remove protective film & inspect magnets", "Verify every cabinet's Power/Data hub is clean and free of metal filings."),
            ),
        ),
        GuidePhase(
            id = "in_p4",
            phaseNumber = 4,
            title = "AC Power & Cat6 Data Cabling",
            durationLabel = "2–3 hrs",
            environmentTag = "Indoor",
            safetyNote = "Keep mains breakers OFF during entire wiring phase. Perform continuity check before energizing!",
            tools = listOf("LAN Cable Tester", "Label Maker", "Cable Ties", "Multimeter"),
            steps = listOf(
                GuideStep("in_p4_s1", "Wire AC Power daisy-chains", "Balance columns across phases; never exceed 80% of cable or PowerCON jumper rating (~14A max per loop).", specValue = "2.5 mm² Cu"),
                GuideStep("in_p4_s2", "Run Cat6 STP Data cables (T568B)", "Connect processor port 1 -> first cabinet IN -> OUT to next in serpentine/column order. Keep runs < 80m.", criticalTip = "Label every cable both ends (e.g., P1-IN, P1-OUT, P2-BACKUP) for rapid future servicing."),
                GuideStep("in_p4_s3", "Route redundant backup loop (if supported)", "Return end-of-chain cabinet OUT back to processor's paired backup Ethernet port."),
            ),
        ),
        GuidePhase(
            id = "in_p5",
            phaseNumber = 5,
            title = "Module Mounting (Fine-Pitch Care)",
            durationLabel = "1–3 hrs",
            environmentTag = "Indoor",
            safetyNote = "Fine-pitch SMDs (≤P2.0) chip easily! Wear ESD gloves and NEVER tap module edges together.",
            tools = listOf("ESD Gloves", "Vacuum Suction Tool", "Spare M4 Screws"),
            steps = listOf(
                GuideStep("in_p5_s1", "Check arrow orientation on PCB back", "Every module's UP arrow must point skyward; match HUB75 red stripe pin-1 orientation."),
                GuideStep("in_p5_s2", "Snap/lock modules gently from bottom-center", "Seat magnetic posts straight in without sliding across adjacent SMD diodes."),
                GuideStep("in_p5_s3", "Adjust seam leveling screws", "Gently pull recessed corners forward so hand-swipe across seams feels completely smooth."),
            ),
        ),
        GuidePhase(
            id = "in_p6",
            phaseNumber = 6,
            title = "First Energize & Controller Config",
            durationLabel = "1–2 hrs",
            environmentTag = "Indoor",
            tools = listOf("Laptop (NovaLCT / Colorlight)", "Digital Multimeter"),
            steps = listOf(
                GuideStep("in_p6_s1", "Stagger-start breakers & measure 5V DC", "Switch ON main DB, then one column breaker at a time. Spot-check SMPS outputs read 4.9V–5.1V DC."),
                GuideStep("in_p6_s2", "Send verified .rcfgx configuration", "Load module .rcfgx file onto receiver cards and click 'Save to Hardware'."),
                GuideStep("in_p6_s3", "Map Screen Topology", "Drag exact cabinet rows × columns in Screen Connection matching physical Cat6 flow order."),
            ),
        ),
        GuidePhase(
            id = "in_p7",
            phaseNumber = 7,
            title = "Color Calibration & Test Patterns",
            durationLabel = "1 hr",
            environmentTag = "Indoor",
            tools = listOf("Controller Laptop", "Camera / Lux Meter"),
            steps = listOf(
                GuideStep("in_p7_s1", "Inspect solid R, G, B, White & Black", "Walk 1m and 5m away checking for dead pixels, color cast, loose ribbons, or seam gaps."),
                GuideStep("in_p7_s2", "Match white balance & brightness", "Set comfortable indoor brightness (15%–35% for boardrooms; 6500K neutral white).", specValue = "3840Hz+ Camera"),
            ),
        ),
        GuidePhase(
            id = "in_p8",
            phaseNumber = 8,
            title = "Burn-In Test & Handover Backup",
            durationLabel = "24 hrs",
            environmentTag = "Indoor",
            tools = listOf("USB Backup Drive", "IR Thermometer"),
            steps = listOf(
                GuideStep("in_p8_s1", "Run 12–24 hr dynamic video burn-in", "Scan rear wall/cabinets with IR thermometer — confirm SMPS stays below 60°C."),
                GuideStep("in_p8_s2", "Archive .rcfgx & wiring diagram", "Copy working .rcfgx, topology map, breaker schedule & spare bin code onto labeled USB drive left at site."),
            ),
        ),
    )

    val outdoorInstallPhases: List<GuidePhase> = listOf(
        GuidePhase(
            id = "out_p1",
            phaseNumber = 1,
            title = "Wind-Load Engineering & Foundation",
            durationLabel = "1–3 days",
            environmentTag = "Outdoor",
            safetyNote = "Outdoor walls face typhoon/monsoon forces (120–160 km/h). Always verify footing concrete & bolt ratings with a structural engineer.",
            tools = listOf("Laser Level", "Total Station", "Rebar Detector", "Concrete Core Kit"),
            steps = listOf(
                GuideStep("out_p1_s1", "Verify foundation cure & anchor layout", "For unipoles/billboards: M20–M30 HDG anchor bolts embedded in reinforced concrete allowed to cure 14–28 days.", specValue = "Wind ≥ 120 km/h"),
                GuideStep("out_p1_s2", "Check solar orientation & service clearance", "Leave rear catwalk ≥ 700mm wide for safe rear-door service with fall-arrest anchor points."),
            ),
        ),
        GuidePhase(
            id = "out_p2",
            phaseNumber = 2,
            title = "Galvanized MS / Alloy Frame Fabrication",
            durationLabel = "1–2 days",
            environmentTag = "Outdoor",
            safetyNote = "Hot-work permit + fall harness mandatory above 2m height. Never weld directly onto live electrical earthing.",
            tools = listOf("MIG/Arc Welder", "Cold-Galv Spray", "Laser Plumb", "Crane/Scaffold"),
            steps = listOf(
                GuideStep("out_p2_s1", "Erect HDG MS SHS grid (or Al 6061 coastal)", "Weld cross-bracing gussets and plumb vertical posts strictly within ±2mm over full height."),
                GuideStep("out_p2_s2", "Coat every weld seam immediately", "Brush slag -> cold-galvanize zinc primer -> 2 coats epoxy PU paint to prevent monsoon rust streaks."),
                GuideStep("out_p2_s3", "Install top rain canopy / flashing", "Slope sheet-metal sun/rain hood forward away from cabinet top vents."),
            ),
        ),
        GuidePhase(
            id = "out_p3",
            phaseNumber = 3,
            title = "Dedicated Earthing & Lightning Protection",
            durationLabel = "3–4 hrs",
            environmentTag = "Outdoor",
            safetyNote = "Proper earthing prevents both lethal shocks AND thousands of dollars in monsoon surge damage.",
            tools = listOf("Earth Resistance Tester", "Copper Bonding Tape", "Crimping Tool"),
            steps = listOf(
                GuideStep("out_p3_s1", "Drive dual copper-bonded earth rods", "Install chemical/salt earth pit measuring < 2.0Ω resistance to ground.", specValue = "R < 2.0 Ω"),
                GuideStep("out_p3_s2", "Bond frame, lightning arrestor & DB", "Use 16mm²+ green/yellow copper earth lead from top frame down to DB earth bar."),
                GuideStep("out_p3_s3", "Install Type-2 SPD Surge Arrestor in DB", "40kA SPD clamps lightning & grid spikes before they reach SMPS units.", specValue = "40kA SPD"),
            ),
        ),
        GuidePhase(
            id = "out_p4",
            phaseNumber = 4,
            title = "IP65 Cabinet Hoisting & Weather Sealing",
            durationLabel = "4–8 hrs",
            environmentTag = "Outdoor",
            safetyNote = "Never hoist cabinets in wind > 25 km/h or lightning. Use taglines and rated slings.",
            tools = listOf("Chain Hoist / Crane", "SS304/316 Bolts", "Silicone Gun", "Torque Wrench"),
            steps = listOf(
                GuideStep("out_p4_s1", "Bolt IP65 cabinets using SS304/316 hardware", "Use spring washers and lock-nuts on EVERY mounting point; check front face alignment continuously."),
                GuideStep("out_p4_s2", "Seal top & vertical expansion seams", "Apply UV-stable neutral-cure silicone sparingly on top canopy flashings; NEVER clog bottom weep drain holes!"),
                GuideStep("out_p4_s3", "Verify rear door EPDM gaskets", "Ensure doors compress gaskets uniformly and locks engage fully."),
            ),
        ),
        GuidePhase(
            id = "out_p5",
            phaseNumber = 5,
            title = "Weatherproof Power & Signal Wiring",
            durationLabel = "3–5 hrs",
            environmentTag = "Outdoor",
            tools = listOf("Cable Gland Wrench", "LAN Tester", "Dielectric Grease", "Heat Shrink"),
            steps = listOf(
                GuideStep("out_p5_s1", "Form mandatory U-shaped DRIP LOOPS", "Drop every cable below cabinet entry gland before looping upward so rainwater drips off instead of tracking inside.", criticalTip = "Missing drip loops cause ~60% of outdoor rainwater cabinet failures!"),
                GuideStep("out_p5_s2", "Use Armored SWA / UV-Jacket Cat6 STP", "Seal outdoor PowerCON/EtherCON couplings with dielectric silicone grease and waterproof caps on unused ports."),
                GuideStep("out_p5_s3", "Convert runs > 80m to Single-Mode Fiber", "Eliminates lightning induction on long outdoor Ethernet runs between pole and control room."),
            ),
        ),
        GuidePhase(
            id = "out_p6",
            phaseNumber = 6,
            title = "Staggered Power DB & Thermal Control",
            durationLabel = "2–3 hrs",
            environmentTag = "Outdoor",
            tools = listOf("Clamp Meter", "Insulation Tester (Megger)", "IR Thermometer"),
            steps = listOf(
                GuideStep("out_p6_s1", "Megger test all circuits before energizing", "Verify L–E and N–E insulation resistance > 1 MΩ prior to closing main breaker."),
                GuideStep("out_p6_s2", "Configure PLC/Relay stagger-on timers", "Stage cabinet columns 1–2 seconds apart on startup to eliminate massive inrush current spikes."),
                GuideStep("out_p6_s3", "Test cooling fans & thermostats", "Verify cabinet exhaust fans draw cool air from bottom louvers and push hot air out top vents.", specValue = "Fan Trigger ~38°C"),
            ),
        ),
        GuidePhase(
            id = "out_p7",
            phaseNumber = 7,
            title = "Ambient Light Sensor & Auto-Brightness",
            durationLabel = "1 hr",
            environmentTag = "Outdoor",
            tools = listOf("NovaLCT Laptop", "Lux Meter"),
            steps = listOf(
                GuideStep("out_p7_s1", "Mount light sensor facing ambient sky", "Install away from direct headlight glare or shadows cast by the cabinet frame."),
                GuideStep("out_p7_s2", "Program day/night brightness curve", "Full bright daylight: 85–100% (5500–7500 nits) • Dusk: 45% • Night: 12–20% (prevents glare & saves 65% power!)."),
            ),
        ),
        GuidePhase(
            id = "out_p8",
            phaseNumber = 8,
            title = "48-Hour Weather & White-Screen Burn-In",
            durationLabel = "48 hrs",
            environmentTag = "Outdoor",
            tools = listOf("IR Camera / Thermometer", "Clamp Meter"),
            steps = listOf(
                GuideStep("out_p8_s1", "Thermal audit at peak midday sun", "Confirm cabinet internal temp stays below 60°C and SMPS current ≤ 80% rated amps."),
                GuideStep("out_p8_s2", "Water-spray hose test (simulated rain)", "Lightly mist rear door seams and top hood at angle — open after 15 min to confirm bone-dry interior."),
            ),
        ),
        GuidePhase(
            id = "out_p9",
            phaseNumber = 9,
            title = "Safety Sign-Off & Spare Kit Handover",
            durationLabel = "1 hr",
            environmentTag = "Outdoor",
            tools = listOf("Lockout Padlock", "Waterproof Folder", "USB Backup"),
            steps = listOf(
                GuideStep("out_p9_s1", "Label DB breakers & emergency cutoff", "Affix weatherproof acrylic schematic inside DB door + emergency E-STOP switch at pole base."),
                GuideStep("out_p9_s2", "Hand over spares & .rcfgx archive", "Store sealed spare modules, 1–2 SMPS, RX card, and backup config USB in dry indoor office."),
            ),
        ),
    )

    val repairProcedures: List<RepairProcedure> = listOf(
        RepairProcedure(
            id = "rep_module_swap",
            title = "Swapping an Indoor or Outdoor LED Module",
            difficulty = "Easy",
            estMinutes = 10,
            appliesTo = "All P0.9–P16 SMD/DIP Walls",
            safetyWarning = "Always power OFF that cabinet's SMPS before pulling HUB75 ribbons or 5V power connectors.",
            tools = listOf("Vacuum Suction Tool (front service)", "Hex/Phillips Driver", "ESD Gloves", "Multimeter"),
            spareParts = listOf("Same-pitch / same-batch LED module", "Replacement rubber gasket (outdoor)"),
            steps = listOf(
                GuideStep("rm1", "Isolate cabinet power", "Confirm cabinet status LEDs are completely dark before extraction."),
                GuideStep("rm2", "Extract faulty module gently", "Indoor magnet: attach suction cup squarely, pull straight out until magnets release. Outdoor rear: undo perimeter mounting screws evenly."),
                GuideStep("rm3", "Inspect 5V terminal & HUB75 socket", "Verify no melted plastic, bent pins, or corrosion inside mating connectors."),
                GuideStep("rm4", "Check spare module resistance", "Ohmmeter across +5V and GND should NOT read dead short (~0Ω)."),
                GuideStep("rm5", "Install spare facing UP arrow", "Firmly seat red-stripe pin-1 on HUB75 and tighten 5V power plug securely."),
            ),
            verificationTest = "Energize cabinet -> display solid R, G, B, White -> verify alignment & uniform brightness with adjacent tiles.",
        ),
        RepairProcedure(
            id = "rep_smps_swap",
            title = "Replacing a Failed 5V / 4.5V SMPS Power Supply",
            difficulty = "Moderate",
            estMinutes = 20,
            appliesTo = "All LED Cabinets",
            safetyWarning = "LETHAL 230V/400V AC HAZARD. Turn OFF branch MCB, verify 0V AC with multimeter, and wait 60s for capacitor discharge.",
            tools = listOf("True-RMS Multimeter", "Insulated Screwdrivers", "Thermal Paste / Pad", "Cable Ties"),
            spareParts = listOf("Matching Voltage/Amps SMPS (e.g., 5V 60A)", "Insulated fork crimps"),
            steps = listOf(
                GuideStep("rs1", "Photograph existing terminal wiring", "Document L, N, Earth (AC input) and +V / -V (DC output) before disconnecting a single wire."),
                GuideStep("rs2", "Remove old SMPS mounting bolts", "Clean aluminum backplate dust so the new unit transfers heat efficiently."),
                GuideStep("rs3", "Mount & torque terminals tight", "Secure AC (L/N/E) first, then double-check DC polarity (+V red, COM/GND black). Never reverse polarity!"),
                GuideStep("rs4", "No-load bench voltage check", "Disconnect DC output briefly -> power ON -> adjust +V ADJ trimpot cleanly to 5.00V ± 0.05V (or 4.50V)."),
                GuideStep("rs5", "Reconnect DC load & verify under White", "Measure voltage again on 100% pure White screen; confirm ≥ 4.85V DC under full load."),
            ),
            verificationTest = "Run wall 15 min on bright content -> verify SMPS cooling fan spins freely and casing stays < 58°C.",
        ),
        RepairProcedure(
            id = "rep_cat6_crimp",
            title = "Re-Crimping Shielded Cat6 STP (T568B Standard)",
            difficulty = "Easy",
            estMinutes = 8,
            appliesTo = "All Ethernet Data Links",
            safetyWarning = "Never mix T568A on one end and T568B on the other — keep strict straight-through wiring with metal shield ground.",
            tools = listOf("RJ45 Pass-Through Crimper", "Wire Stripper", "LAN 8-Pin Tester", "Flush Cutters"),
            spareParts = listOf("Shielded FTP/STP RJ45 Plugs", "Rubber strain-relief boots"),
            steps = listOf(
                GuideStep("rc1", "Strip 25 mm outer jacket cleanly", "Do not nick copper twists; fold back braided shield & drain wire around jacket."),
                GuideStep("rc2", "Arrange T568B color order left-to-right", "Clip tab facing DOWN: 1-Org/W, 2-Org, 3-Grn/W, 4-Blu, 5-Blu/W, 6-Grn, 7-Brn/W, 8-Brn.", specValue = "T568B Standard"),
                GuideStep("rc3", "Flatten, trim flush & insert fully", "Ensure every copper core bottoms out visibly at the clear plug nose and shield contacts metal collar."),
                GuideStep("rc4", "Crimp firmly once", "Give a gentle tug test on the jacket strain-relief clamp."),
            ),
            verificationTest = "Confirm pins 1–8 + G (shield) light sequentially in matching order on LAN cable tester.",
        ),
        RepairProcedure(
            id = "rep_rx_card",
            title = "Receiver Card Swap & .RCFGX Recovery",
            difficulty = "Moderate",
            estMinutes = 15,
            appliesTo = "NovaStar / Colorlight Cabinets",
            safetyWarning = "Wear ESD wrist strap and verify 5V polarity on green power plug before turning ON.",
            tools = listOf("Laptop with NovaLCT / LEDVision", "Backup .rcfgx File", "ESD Strap", "Label Tape"),
            spareParts = listOf("Compatible Receiver Card (e.g. MRV336 / A5s Plus)"),
            steps = listOf(
                GuideStep("rr1", "Read healthy cabinet config FIRST", "In NovaLCT -> Receiving Card -> 'Read from Receiving Card' -> Save backup file locally."),
                GuideStep("rr2", "Label every HUB75 ribbon slot", "Mark J1, J2, J3... and Cat6 IN/OUT before pulling cables from old card."),
                GuideStep("rr3", "Install new card & reconnect", "Seat standoffs firmly; attach +5V/GND, HUB75 ribbons, then Cat6 cables."),
                GuideStep("rr4", "Send config & Save to Hardware", "Select the replaced cabinet address -> 'Send to Receiving Card' -> ALWAYS click 'Save to Hardware'."),
            ),
            verificationTest = "Confirm green LED blinks 1×/sec heartbeat, image aligns with neighbors, and survives full cabinet power-cycle.",
        ),
        RepairProcedure(
            id = "rep_smd_led",
            title = "Bench Reflow / Replace Dead SMD LED Bead",
            difficulty = "Advanced",
            estMinutes = 15,
            appliesTo = "Indoor & Outdoor SMD Modules",
            safetyWarning = "Fumes hazard: work in ventilated area. Keep hot-air nozzle ≤ 300°C to avoid scorching adjacent black plastic masks.",
            tools = listOf("Hot-Air Rework Station", "Micro-Tweezers", "No-Clean Flux", "Low-Temp Solder Paste", "Loupe"),
            spareParts = listOf("Same-Bin SMD RGB LED (1010/1515/1921/2121/3535)"),
            steps = listOf(
                GuideStep("rl1", "Remove front mask & clean silicone", "Unscrew mask cleanly; on potted outdoor tiles gently lift silicone around ONLY the dead diode."),
                GuideStep("rl2", "Note polarity notch before removal", "Check chamfered/cut corner position on adjacent healthy LEDs — mounting backward burns out the new LED."),
                GuideStep("rl3", "Flux & lift dead diode", "Pre-heat area gently at 270–290°C; lift diode straight up with tweezers without pulling copper pads."),
                GuideStep("rl4", "Tin pads, place new LED & reflow", "Clean pads with wick, apply tiny dots of solder paste, align new diode, and reflow cleanly until self-centered."),
                GuideStep("rl5", "Re-seal (outdoor only)", "Apply microscopic bead of clear neutral-cure silicone around base after testing."),
            ),
            verificationTest = "Test solid R, G, B, and Grayscale gradients — verify brightness and color match neighbors.",
        ),
        RepairProcedure(
            id = "rep_ic_rework",
            title = "Driver IC / 74HC245 Buffer Replacement",
            difficulty = "Advanced",
            estMinutes = 25,
            appliesTo = "All LED Module PCBs",
            safetyWarning = "Shield adjacent SMD LEDs and plastic sockets with Kapton heat tape before using hot air.",
            tools = listOf("Hot-Air Rework Station", "Kapton Tape", "Flux Gel", "Solder Wick", "Fine Soldering Iron"),
            spareParts = listOf("Exact part-number IC (e.g. ICN2037 / MBI5124 / 74HC245 / 4953)"),
            steps = listOf(
                GuideStep("ri1", "Mask surrounding area with Kapton tape", "Protect nearby plastic HUB75 socket and electrolytic capacitors."),
                GuideStep("ri2", "Mark Pin-1 dot orientation", "Note exact location of Pin-1 dimple on PCB silkscreen before desoldering."),
                GuideStep("ri3", "Remove faulty IC & flatten pads", "Apply generous flux, heat pins evenly, lift cleanly, then wick away excess solder."),
                GuideStep("ri4", "Align & solder replacement IC", "Tack opposite corner pins first, drag-solder remaining pins with clean flux, inspect for zero solder bridges."),
                GuideStep("ri5", "Clean PCB with 99% IPA", "Brush away conductive flux residue and check adjacent pin continuity."),
            ),
            verificationTest = "Ohmmeter check VCC-to-GND (no short) -> reinstall module -> confirm column/row line restores cleanly.",
        ),
        RepairProcedure(
            id = "rep_waterproof_seal",
            title = "Outdoor Waterproof Gasket & Silicone Reseal",
            difficulty = "Easy",
            estMinutes = 25,
            appliesTo = "Outdoor IP65 Cabinets & Modules",
            safetyWarning = "Use ONLY neutral-cure (alcohol/oxime) silicone — acidic acetoxy silicone corrodes copper PCB traces and silver LED frames!",
            tools = listOf("Caulking Gun", "Plastic Scraper", "99% IPA", "Lint-Free Cloth"),
            spareParts = listOf("Neutral-Cure UV Silicone", "EPDM Foam Gasket Strip"),
            steps = listOf(
                GuideStep("rw1", "Strip peeling silicone & dry moisture", "Remove old cracked sealant completely; clean aluminum frame with IPA until oil-free."),
                GuideStep("rw2", "Replace crushed EPDM door/module gasket", "Ensure continuous corner overlap with zero air gaps."),
                GuideStep("rw3", "Apply angled top bead", "Seal top horizontal seam & sides down to drip edge—leave bottom louver weep slots completely OPEN for condensation drainage."),
            ),
            verificationTest = "Allow silicone 24 hr cure -> light spray-test seam externally and inspect interior dry.",
        ),
    )

    val pmTasks: List<PmTask> = listOf(
        // Daily
        PmTask("pm_d1", PmFrequency.DAILY, "Visual Dead-Pixel & Seam Scan", "Walk canvas checking for dark modules, pink tint, flicker, or stuck caterpillar lines."),
        PmTask("pm_d2", PmFrequency.DAILY, "Auto-Brightness & Fan Noise Check", "Verify outdoor light sensor dims correctly at night; listen for grinding fan bearings.", outdoorOnly = true),
        PmTask("pm_d3", PmFrequency.DAILY, "Controller Temp & Link Check", "Confirm processor LCD shows healthy temp (<50°C) and active primary input."),
        // Weekly
        PmTask("pm_w1", PmFrequency.WEEKLY, "DB Cabinet Thermal Check", "Feel/scan main MCBs and cable lugs with IR thermometer (<65°C under load)."),
        PmTask("pm_w2", PmFrequency.WEEKLY, "Inspect Drip Loops & Door Locks", "Check outdoor rear doors locked tightly and rain gutters free of debris.", outdoorOnly = true),
        // Monthly
        PmTask("pm_m1", PmFrequency.MONTHLY, "Dust Intake Louvers & Fans", "Vacuum/blow out dry dust from SMPS vents and cooling louvers (use dry compressed air).", coastalOrDustyPriority = true),
        PmTask("pm_m2", PmFrequency.MONTHLY, "Spot-Check 5V SMPS Output", "Measure 2–3 random cabinets on bright white (expected 4.85V–5.15V DC)."),
        PmTask("pm_m3", PmFrequency.MONTHLY, "Inspect Salt/Rust Oxidation", "Check mounting bolts, Z-brackets & module pins for white/green salt deposits.", outdoorOnly = true, coastalOrDustyPriority = true),
        PmTask("pm_m4", PmFrequency.MONTHLY, "Backup .RCFGX & Test Redundancy", "Confirm backup Ethernet return link switches seamlessly when primary cable is pulled."),
        // Quarterly
        PmTask("pm_q1", PmFrequency.QUARTERLY, "Soft Anti-Static Front Cleaning", "Gently brush matte face with soft horsehair/ESD brush; NEVER pressure-wash or spray glass cleaner."),
        PmTask("pm_q2", PmFrequency.QUARTERLY, "Torque DB & Frame Bolts", "Re-check breaker screw terminals, PowerCON locks, and accessible frame anchor bolts."),
        PmTask("pm_q3", PmFrequency.QUARTERLY, "Test RCCB Push-Button Trip", "Press physical 'T' test button on every RCCB/ELCB to confirm earth-leakage mechanism works."),
        PmTask("pm_q4", PmFrequency.QUARTERLY, "Inspect Silicone Seams & Gaskets", "Re-seal any UV-cracked top hood silicone before rainy season starts.", outdoorOnly = true),
        // Annual
        PmTask("pm_a1", PmFrequency.ANNUAL, "Earth Pit Resistance Test", "Measure ground pit with earth tester — water/recharge chemical pit if R > 2.0Ω.", outdoorOnly = true),
        PmTask("pm_a2", PmFrequency.ANNUAL, "Full Structural & Corrosion Audit", "Inspect unipole/truss welds, anchor bolts, tension slings, and apply rust touch-up paint.", outdoorOnly = true),
        PmTask("pm_a3", PmFrequency.ANNUAL, "Uniformity & White-Balance Recalibration", "Re-run brightness/color calibration if >5% modules were swapped over the year."),
    )

    val toolkitItems: List<ToolkitItem> = listOf(
        ToolkitItem("tk_1", "Diagnostics", "True-RMS Digital Multimeter & Clamp Meter", "AC/DC 600V, continuity, diode test, 100A clamp", true),
        ToolkitItem("tk_2", "Diagnostics", "8-Pin LAN Cable Tester", "Tests T568B continuity + STP shield", true),
        ToolkitItem("tk_3", "Diagnostics", "IR Laser Thermometer", "Spots overheating MCBs, lugs & SMPS (>70°C)", true),
        ToolkitItem("tk_4", "Diagnostics", "Non-Contact Voltage Tester Pen", "Fast AC presence check before touching cabinet", true),
        ToolkitItem("tk_5", "Mechanical", "Magnetic Vacuum Suction Tool", "Safe zero-damage front-service module removal", true),
        ToolkitItem("tk_6", "Mechanical", "Metric Hex Key & Insulated Screwdriver Set", "VDE 1000V rated Phillips/Flat + M4/M5/M6/M8", true),
        ToolkitItem("tk_7", "Mechanical", "Cross-Line Laser Level + Tape", "Sub-millimeter rail alignment during install", false),
        ToolkitItem("tk_8", "Cabling", "RJ45 Pass-Through Crimper & Flush Cutters", "Shielded Cat6 STP field terminations", true),
        ToolkitItem("tk_9", "Cabling", "Wire Stripper & Fork/Ferrule Crimper", "Clean 1.5/2.5mm² DC & AC lug terminations", true),
        ToolkitItem("tk_10", "Bench Repair", "Hot-Air Rework Station + Fine Soldering Iron", "SMD LED & 74HC245/driver IC rework (280–320°C)", false),
        ToolkitItem("tk_11", "Safety", "ESD Gloves & Wrist Strap", "Prevents static kills on fine-pitch LEDs & RX cards", true),
        ToolkitItem("tk_12", "Safety", "Insulated Electrician Gloves & Fall Harness", "Mandatory for outdoor live DB & work > 2m", true),
        ToolkitItem("tk_13", "Consumables", "99% Isopropyl Alcohol & ESD Brush", "Cleans corrosion/flux without residue", true),
        ToolkitItem("tk_14", "Consumables", "Neutral-Cure Outdoor Silicone + Dielectric Grease", "Never use acidic silicone near PCBs!", false),
        ToolkitItem("tk_15", "Software", "Laptop w/ NovaLCT, LEDVision & USB Backup", "Pre-loaded with site .rcfgx files & firmware", true),
    )

    fun getPhases(isOutdoor: Boolean): List<GuidePhase> =
        if (isOutdoor) outdoorInstallPhases else indoorInstallPhases

    fun getRepairById(id: String): RepairProcedure? =
        repairProcedures.find { it.id == id }

    fun filterPmTasks(isOutdoor: Boolean, isCoastalOrDusty: Boolean): Map<PmFrequency, List<PmTask>> {
        return pmTasks
            .filter { isOutdoor || !it.outdoorOnly }
            .groupBy { it.frequency }
    }
}
