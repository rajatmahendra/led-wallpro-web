package com.example.engine

import com.example.model.DiagnosticNode
import com.example.model.DiagnosticOption
import com.example.model.DiagnosticSeverity
import com.example.model.FaultCategory
import com.example.model.MultimeterRailType
import com.example.model.MultimeterResult
import com.example.model.MultimeterStatus

/**
 * Interactive Troubleshooting Engine:
 * 8 branching root-cause decision trees + live multimeter voltage evaluator.
 */
object TroubleshootingEngine {

    val faultCategories: List<FaultCategory> = listOf(
        FaultCategory(
            id = "cat_flicker",
            title = "Screen Flickering / Shimmer",
            symptomSummary = "Flashing screen, unstable bands, or rolling lines on camera",
            severity = DiagnosticSeverity.HIGH,
            commonCausesCount = 4,
            startNodeId = "flk_start",
            tags = listOf("flicker", "flash", "blink", "camera", "banding", "hz"),
        ),
        FaultCategory(
            id = "cat_module_off",
            title = "Module / Section Off (Black)",
            symptomSummary = "One module, column, cabinet, or cascaded section is dead",
            severity = DiagnosticSeverity.MEDIUM,
            commonCausesCount = 5,
            startNodeId = "off_start",
            tags = listOf("black", "off", "dead", "dark", "blank", "module", "cabinet"),
        ),
        FaultCategory(
            id = "cat_color",
            title = "Color Distortion / Missing RGB",
            symptomSummary = "Pink, green, cyan, or yellow tint; one color channel missing",
            severity = DiagnosticSeverity.MEDIUM,
            commonCausesCount = 4,
            startNodeId = "clr_start",
            tags = listOf("color", "pink", "red", "green", "blue", "tint", "rgb"),
        ),
        FaultCategory(
            id = "cat_dead_pixel",
            title = "Dead Pixels & Caterpillar Lines",
            symptomSummary = "Single dead dots, stuck bright pixels, or full row/column lines",
            severity = DiagnosticSeverity.LOW,
            commonCausesCount = 3,
            startNodeId = "px_start",
            tags = listOf("pixel", "dot", "line", "caterpillar", "stuck", "row", "column"),
        ),
        FaultCategory(
            id = "cat_ghosting",
            title = "Garbled / Ghosting / Torn Image",
            symptomSummary = "Scrambled blocks, smeared shadows, misaligned scan rows",
            severity = DiagnosticSeverity.MEDIUM,
            commonCausesCount = 3,
            startNodeId = "gst_start",
            tags = listOf("garbled", "ghost", "smear", "scrambled", "rcfg", "blur"),
        ),
        FaultCategory(
            id = "cat_no_signal",
            title = "Full Black / No Signal",
            symptomSummary = "Entire LED wall dark while power distribution is switched ON",
            severity = DiagnosticSeverity.CRITICAL,
            commonCausesCount = 4,
            startNodeId = "sig_start",
            tags = listOf("no signal", "processor", "sending card", "black screen", "cat6"),
        ),
        FaultCategory(
            id = "cat_power",
            title = "SMPS Fault / Breaker Tripping",
            symptomSummary = "MCB or RCCB trips, hot SMPS smell, buzzing, or shutting down",
            severity = DiagnosticSeverity.CRITICAL,
            commonCausesCount = 4,
            startNodeId = "pwr_start",
            tags = listOf("smps", "power", "trip", "mcb", "rccb", "short", "overheat", "smoke"),
        ),
        FaultCategory(
            id = "cat_moisture",
            title = "Outdoor Water / Moisture Fault",
            symptomSummary = "Random dots or dead strip after heavy rain, dew, or washdown",
            severity = DiagnosticSeverity.HIGH,
            commonCausesCount = 3,
            startNodeId = "h2o_start",
            tags = listOf("water", "rain", "moisture", "outdoor", "corrosion", "fog"),
        ),
    )

    val nodes: Map<String, DiagnosticNode> = mapOf(
        // ── 1. FLICKERING TREE ────────────────────────────────────────────────
        "flk_start" to DiagnosticNode.QuestionNode(
            nodeId = "flk_start",
            prompt = "How much of the LED video wall is flickering?",
            inspectHint = "Stand back 3 meters and observe whether the flash stays in one tile, one cabinet, or jumps across the entire canvas.",
            options = listOf(
                DiagnosticOption("Entire wall flickers randomly", "Sync, processor, or main AC issue", "flk_camera"),
                DiagnosticOption("Only 1 cabinet flickers", "Data cable or cabinet SMPS issue", "flk_one_cab"),
                DiagnosticOption("Only 1 module (or half-module) flickers", "DC jumper or HUB75 ribbon issue", "flk_one_mod"),
                DiagnosticOption("Looks fine to eyes, rolls on phone/DSLR camera", "Low refresh rate / shutter beat", "flk_diag_cam"),
            ),
        ),
        "flk_camera" to DiagnosticNode.QuestionNode(
            nodeId = "flk_camera",
            prompt = "Does the flicker stop when you press the controller 'Test Pattern' button?",
            inspectHint = "Switch NovaStar/Colorlight processor to solid white/gray internal test pattern.",
            options = listOf(
                DiagnosticOption("Yes — test pattern is rock solid", "HDMI/DVI source or laptop GPU issue", "flk_diag_hdmi"),
                DiagnosticOption("No — even test pattern flickers", "Main Cat6, ground loop, or AC voltage sag", "flk_diag_ground"),
            ),
        ),
        "flk_one_cab" to DiagnosticNode.QuestionNode(
            nodeId = "flk_one_cab",
            prompt = "Check the receiver card green LED inside the flickering cabinet:",
            inspectHint = "Open rear door safely. Observe green status indicator blink pattern.",
            options = listOf(
                DiagnosticOption("Blinking irregularly or flashing fast", "Cat6 data interference / bad RJ45 crimp", "flk_diag_cat6"),
                DiagnosticOption("Steady 1/sec heartbeat, modules still blink", "SMPS DC ripple or loose ground wire", "flk_diag_smps"),
            ),
        ),
        "flk_one_mod" to DiagnosticNode.DiagnosisNode(
            nodeId = "flk_diag_mod",
            rootCauseTitle = "Loose HUB75 Ribbon or Voltage Drop on Module",
            faultyComponent = "16-pin HUB75 Cable / Module 5V Terminal",
            probabilityPct = 82,
            severity = DiagnosticSeverity.MEDIUM,
            safetyWarning = "Power OFF the cabinet before unplugging or reseating HUB75 ribbon cables to avoid hot-plug IC damage.",
            multimeterCheck = "Measure DC across module +/- terminal under 100% white screen. Must hold 4.85V – 5.15V (flicker triggers below 4.55V).",
            fixSteps = listOf(
                "Unplug and reseat both ends of the 16-pin HUB75 ribbon firmly; replace if pins show oxidation or bent latches.",
                "Swap the ribbon cable with an adjacent healthy module to confirm whether the ribbon or the module PCB is faulty.",
                "Tighten the module 5V red/black fork/screw terminals and check for darkened/overheated insulation.",
                "If voltage drops below 4.7V, shorten or upgrade DC jumper wire to 1.5mm²/2.5mm² copper.",
            ),
            requiredTools = listOf("Digital Multimeter", "Hex / Phillips Driver", "ESD Strap"),
            sparePartNeeded = "16-pin HUB75 Ribbon Cable or 5V DC Jumper",
            relatedGuideId = "rep_module_swap",
        ),
        "flk_diag_hdmi" to DiagnosticNode.DiagnosisNode(
            nodeId = "flk_diag_hdmi",
            rootCauseTitle = "Faulty Video Source / HDMI Handshake Loss",
            faultyComponent = "HDMI/DVI Cable, Scaler Input, or PC GPU Refresh",
            probabilityPct = 88,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Ensure media server and processor share the same AC power ground to prevent HDMI port burnout.",
            multimeterCheck = "Check AC Neutral-to-Earth voltage between PC chassis and processor chassis (< 2.0V AC).",
            fixSteps = listOf(
                "Replace long passive HDMI cables (>10m) with active optical HDMI (AOC) or 3G-SDI/fiber extenders.",
                "Lock output resolution & refresh rate to 1920×1080 @ 60Hz (disable variable refresh / HDR auto-switch).",
                "Bypass any splitter or HDMI matrix directly into the processor to isolate the bad link.",
            ),
            requiredTools = listOf("Spare HDMI 2.0 Cable", "Test Laptop"),
            sparePartNeeded = "AOC Optical HDMI Cable or DVI Adapter",
        ),
        "flk_diag_ground" to DiagnosticNode.DiagnosisNode(
            nodeId = "flk_diag_ground",
            rootCauseTitle = "Floating Earth Ground / Main AC Voltage Instability",
            faultyComponent = "DB Earthing, Neutral-Earth Fault, or Overloaded Phase",
            probabilityPct = 79,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "High shock hazard if ground floats above 5V AC. Wear insulated electrician gloves and verify earth pit before touching metal frames.",
            multimeterCheck = "AC mode: Live-Neutral must be 215–240V (or 110–125V). Neutral-Earth MUST be < 2.0V AC.",
            fixSteps = listOf(
                "Disconnect suspect phase breakers one by one to check for unbalanced load causing voltage sag.",
                "Verify earthing wire continuity between metal wall frame, DB ground bus, and earth pit (< 2Ω).",
                "Re-send the verified .rcfgx configuration and check frame-rate sync (Genlock/60Hz) in NovaLCT.",
                "If on a diesel generator, verify AVR voltage stability (400V ± 5%, 50Hz/60Hz steady).",
            ),
            requiredTools = listOf("True-RMS Clamp Meter", "Earth Tester", "Insulated Screwdriver"),
            sparePartNeeded = "Voltage Stabilizer / Copper Earth Bond Strap",
        ),
        "flk_diag_cat6" to DiagnosticNode.DiagnosisNode(
            nodeId = "flk_diag_cat6",
            rootCauseTitle = "Degraded Cat6 Data Link or EMI Crosstalk",
            faultyComponent = "RJ45 Connector / Unshielded Cat6 Patch Cable",
            probabilityPct = 85,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Keep data cables at least 15 cm away from high-current AC feeder cables or cross them at 90° angles only.",
            multimeterCheck = "Use LAN cable tester across all 8 pins (1–8 straight T568B, shield continuity intact).",
            fixSteps = listOf(
                "Swap the incoming Cat6 jumper feeding the flickering cabinet from the previous cabinet.",
                "Re-crimp RJ45 heads strictly using T568B pinout with shielded FTP/STP gold-plated plugs.",
                "Keep total copper Ethernet run under 80m; convert runs >80m to single-mode fiber.",
            ),
            requiredTools = listOf("RJ45 Crimper", "LAN Cable Tester", "Flush Cutters"),
            sparePartNeeded = "Shielded Cat6 STP Patch Cable (T568B)",
            relatedGuideId = "rep_cat6_crimp",
        ),
        "flk_diag_smps" to DiagnosticNode.DiagnosisNode(
            nodeId = "flk_diag_smps",
            rootCauseTitle = "Failing SMPS Capacitors / Thermal Protection Cycling",
            faultyComponent = "5V Switching Power Supply (SMPS)",
            probabilityPct = 84,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "AC input terminals inside cabinet carry lethal 230V/400V. Isolate cabinet breaker and wait 60 seconds for capacitors to discharge.",
            multimeterCheck = "Measure DC output during bright white pattern. Healthy SMPS holds 5.0V ± 0.1V with < 80mV AC ripple.",
            fixSteps = listOf(
                "Check if SMPS cooling fan is jammed with dust (thermal cut-off causes rhythmic pulsing every few seconds).",
                "Check AC input voltage at L/N terminals while wall runs at 100% brightness.",
                "Trim the +V ADJ potentiometer carefully to 5.0V DC ONLY if stable; otherwise replace the entire SMPS.",
            ),
            requiredTools = listOf("Digital Multimeter", "Insulated Flat/Phillips Driver", "Compressed Air"),
            sparePartNeeded = "Matching 5V 60A/40A SMPS Unit",
            relatedGuideId = "rep_smps_swap",
        ),
        "flk_diag_cam" to DiagnosticNode.DiagnosisNode(
            nodeId = "flk_diag_cam",
            rootCauseTitle = "Refresh Rate / Camera Shutter Beat (Moiré Banding)",
            faultyComponent = "Controller Refresh Setting / Low-Refresh Driver IC",
            probabilityPct = 93,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "No electrical hazard — configuration and optical sync issue only.",
            multimeterCheck = "Not required. Confirm driver IC spec (1920Hz vs 3840Hz+ PWM) in RCFG file.",
            fixSteps = listOf(
                "Open NovaLCT / Colorlight -> Receiving Card -> increase DCLK / Refresh Rate to 3840Hz (if PWM IC supports it).",
                "Set camera shutter speed to 1/50s, 1/60s, or 1/120s matching the processor frame rate (50Hz or 60Hz).",
                "Enable Genlock sync if running multi-camera broadcast shoots.",
                "Keep wall brightness between 30–60% for studio cameras to avoid clipping & banding.",
            ),
            requiredTools = listOf("Controller Laptop", "Camera Monitor"),
            sparePartNeeded = "None (Upgrade to 3840Hz PWM modules for permanent fix)",
        ),

        // ── 2. MODULE / SECTION OFF TREE ──────────────────────────────────────
        "off_start" to DiagnosticNode.QuestionNode(
            nodeId = "off_start",
            prompt = "Describe the exact blackout shape on the LED wall:",
            inspectHint = "Trace the wiring direction (data goes left-to-right or serpentines). The FIRST dead tile holds the fault.",
            options = listOf(
                DiagnosticOption("Single isolated module is dead", "Power or ribbon to 1 tile", "off_single_mod"),
                DiagnosticOption("One module + all modules after it are dead", "Cascade power/data break", "off_diag_cascade"),
                DiagnosticOption("One entire cabinet is black", "Cabinet AC/SMPS or Cat6 feed", "off_one_cab"),
                DiagnosticOption("One cabinet + every cabinet downstream", "Upstream Cat6 / Sending port", "off_diag_cab_chain"),
            ),
        ),
        "off_single_mod" to DiagnosticNode.QuestionNode(
            nodeId = "off_single_mod",
            prompt = "Check the tiny DC LED or touch the back of the dead module carefully:",
            inspectHint = "Compare warmth against neighbor modules (powered modules run slightly warm).",
            options = listOf(
                DiagnosticOption("Cold & zero voltage at DC pins", "Open 5V wire or shorted module", "off_diag_dc_dead"),
                DiagnosticOption("Warm / 5.0V DC present at pins", "Data ribbon, bad 74HC245, or dead module", "off_diag_data_mod"),
            ),
        ),
        "off_one_cab" to DiagnosticNode.QuestionNode(
            nodeId = "off_one_cab",
            prompt = "Open the cabinet rear door and inspect the SMPS & receiver card LEDs:",
            inspectHint = "Look for green power LED on SMPS and blinking green LED on receiver card.",
            options = listOf(
                DiagnosticOption("Both SMPS LED & RX LED are OFF", "AC power missing or tripped/dead SMPS", "off_diag_cab_ac"),
                DiagnosticOption("SMPS green LED ON, RX LED OFF", "5V jumper to receiver card broken", "off_diag_rx_pwr"),
                DiagnosticOption("RX blinks slow (1x / 3 sec)", "Power OK — no Ethernet data signal", "off_diag_cab_chain"),
            ),
        ),
        "off_diag_dc_dead" to DiagnosticNode.DiagnosisNode(
            nodeId = "off_diag_dc_dead",
            rootCauseTitle = "Loss of 5V DC Supply to Module",
            faultyComponent = "5V DC Power Jumper / Loose Fork Terminal / Tripped SMPS Channel",
            probabilityPct = 86,
            severity = DiagnosticSeverity.MEDIUM,
            safetyWarning = "Before connecting a new module, check resistance across module +5V and GND pins to rule out a dead short.",
            multimeterCheck = "DC mode at module header: Expected 4.9V–5.1V. Resistance mode (power OFF): > 10Ω across +/- (if ~0Ω, module is shorted!).",
            fixSteps = listOf(
                "Inspect the red (+5V) and black (GND) leads between SMPS and dead module for burnt crimps or loose screws.",
                "Test continuity from SMPS terminal block to module connector.",
                "If module PCB measures short-circuit (~0Ω), replace the module — do NOT force-power it.",
            ),
            requiredTools = listOf("Digital Multimeter", "Crimper / Screwdriver"),
            sparePartNeeded = "5V DC Jumper Harness (or spare module if shorted)",
            relatedGuideId = "rep_module_swap",
        ),
        "off_diag_data_mod" to DiagnosticNode.DiagnosisNode(
            nodeId = "off_diag_data_mod",
            rootCauseTitle = "Interrupted HUB75 Data or Dead Input Buffer IC (74HC245)",
            faultyComponent = "HUB75 Ribbon Cable or Module Input IC",
            probabilityPct = 81,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Always power OFF before swapping HUB75 ribbons. Never bend pins at an angle.",
            multimeterCheck = "Verify 5.0V DC arrives at module pin header and GND continuity to receiver card.",
            fixSteps = listOf(
                "Swap the incoming HUB75 flat cable from the previous working module/receiver card.",
                "If still dark, swap this dead module with a working neighbor: if the fault stays in the same SLOT -> bad receiver card port; if it follows the MODULE -> replace module or rework 74HC245 buffer IC.",
            ),
            requiredTools = listOf("Spare HUB75 Ribbon", "Suction Tool / Hex Key"),
            sparePartNeeded = "Spare LED Module or 74HC245 Buffer IC",
            relatedGuideId = "rep_ic_rework",
        ),
        "off_diag_cascade" to DiagnosticNode.DiagnosisNode(
            nodeId = "off_diag_cascade",
            rootCauseTitle = "Serial Signal Cascade Break (Output Buffer Fault)",
            faultyComponent = "Last Working Module OR First Dead Module HUB75 Link",
            probabilityPct = 89,
            severity = DiagnosticSeverity.MEDIUM,
            safetyWarning = "Label ribbon cable IN/OUT arrows correctly during swapping so you do not reverse scan directions.",
            multimeterCheck = "Confirm 5.0V DC exists on both the last working module AND the first dark module.",
            fixSteps = listOf(
                "Focus strictly on the link BETWEEN the last working module and the FIRST black module.",
                "Replace the short HUB75 ribbon connecting those two modules.",
                "Bypass test: plug the ribbon from the last working module's OUT directly into the 2nd dark module to confirm if the 1st dark module's input IC is blocking data.",
            ),
            requiredTools = listOf("Spare HUB75 Ribbon", "ESD Gloves"),
            sparePartNeeded = "HUB75 Ribbon Cable / Matching LED Module",
            relatedGuideId = "rep_module_swap",
        ),
        "off_diag_cab_ac" to DiagnosticNode.DiagnosisNode(
            nodeId = "off_diag_cab_ac",
            rootCauseTitle = "Cabinet AC Input Lost / Dead SMPS",
            faultyComponent = "PowerCON Jumper, Branch MCB, or SMPS Fuse",
            probabilityPct = 88,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "Lethal 230V/400V AC present. Lock out/tag out branch breaker before inspecting AC terminals.",
            multimeterCheck = "Measure AC L-to-N at cabinet inlet (220–240V or 110–125V). If AC OK but DC = 0V, SMPS is dead.",
            fixSteps = listOf(
                "Check the branch MCB inside the main Distribution Box (DB) for trips.",
                "Verify PowerCON/aviation AC jumper from the previous cabinet is locked tightly (twist until click).",
                "Check internal inline glass/ceramic fuse inside cabinet if fitted; replace dead SMPS unit if AC reaches it with 0V DC out.",
            ),
            requiredTools = listOf("True-RMS Multimeter", "Insulated Screwdrivers"),
            sparePartNeeded = "PowerCON AC Jumper / Replacement SMPS",
            relatedGuideId = "rep_smps_swap",
        ),
        "off_diag_rx_pwr" to DiagnosticNode.DiagnosisNode(
            nodeId = "off_diag_rx_pwr",
            rootCauseTitle = "Failed Receiver Card or Broken 5V RX Supply",
            faultyComponent = "Receiver Card (e.g. MRV336 / A5s) or 5V Feed Wire",
            probabilityPct = 85,
            severity = DiagnosticSeverity.MEDIUM,
            safetyWarning = "Confirm correct polarity (+5V red, GND black) before inserting a new receiver card — reverse polarity destroys it instantly.",
            multimeterCheck = "Measure DC directly across receiver card screw terminal: must read 4.9V–5.1V DC.",
            fixSteps = listOf(
                "Check the 2-pin 5V power wire from SMPS to the receiver card for loose crimp or broken wire.",
                "If 5.0V is present and all RX LEDs remain dead, replace the receiver card and resend .rcfgx config.",
            ),
            requiredTools = listOf("Digital Multimeter", "Laptop with NovaLCT"),
            sparePartNeeded = "Matching Receiver Card + Backup .rcfgx file",
            relatedGuideId = "rep_rx_card",
        ),
        "off_diag_cab_chain" to DiagnosticNode.DiagnosisNode(
            nodeId = "off_diag_cab_chain",
            rootCauseTitle = "Broken Ethernet Data Chain Between Cabinets",
            faultyComponent = "Cat6 STP Jumper or Upstream Cabinet Output RJ45 Port",
            probabilityPct = 90,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Secure waterproof EtherCON gaskets tightly on outdoor walls after replacing cables.",
            multimeterCheck = "LAN cable continuity tester on all 8 conductors (pins 1–8 straight).",
            fixSteps = listOf(
                "Replace the Cat6 jumper running from the LAST working cabinet's OUT port to the FIRST dark cabinet's IN port.",
                "Test swapping ports A/B on the sending card or receiver card to rule out a damaged RJ45 socket.",
                "If running redundant loop mode, connect the spare backup Ethernet return line to restore video immediately.",
            ),
            requiredTools = listOf("LAN Tester", "RJ45 Crimper"),
            sparePartNeeded = "Cat6 STP Shielded Patch Cable",
            relatedGuideId = "rep_cat6_crimp",
        ),

        // ── 3. COLOR DISTORTION TREE ──────────────────────────────────────────
        "clr_start" to DiagnosticNode.QuestionNode(
            nodeId = "clr_start",
            prompt = "Test with pure solid RED, then GREEN, then BLUE test patterns. What do you see?",
            inspectHint = "Pure RGB test patterns instantly reveal which signal lane or LED color is broken.",
            options = listOf(
                DiagnosticOption("One color (R, G, or B) missing on 1 module", "HUB75 pin or driver IC", "clr_diag_rgb_pin"),
                DiagnosticOption("Pink / Yellow tint on high brightness WHITE", "Severe DC voltage drop (< 4.3V)", "clr_diag_vdrop"),
                DiagnosticOption("Colors swapped (Red looks Blue or Green)", "Wrong RCFG color order", "clr_diag_rcfg"),
                DiagnosticOption("One module looks brighter/warmer than neighbors", "Batch/calibration mismatch", "clr_diag_calib"),
            ),
        ),
        "clr_diag_rgb_pin" to DiagnosticNode.DiagnosisNode(
            nodeId = "clr_diag_rgb_pin",
            rootCauseTitle = "Open R1/G1/B1 Pin on HUB75 Cable or Cold Solder Joint",
            faultyComponent = "HUB75 Pin 1–7 / Driver IC Output Pin",
            probabilityPct = 87,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Power down cabinet before unplugging flat ribbon cables.",
            multimeterCheck = "Check continuity of pins 1(R1), 2(G1), 3(B1), 5(R2), 6(G2), 7(B2) end-to-end on the HUB75 cable.",
            fixSteps = listOf(
                "Replace the 16-pin HUB75 ribbon cable feeding the module.",
                "If the tint affects ONLY the top half or bottom half of the module, suspect R1/G1/B1 vs R2/G2/B2 pin or buffer IC.",
                "Inspect the PCB solder joints behind the HUB75 socket for cracked solder rings; reflow if cracked.",
            ),
            requiredTools = listOf("Multimeter", "Spare HUB75 Ribbon", "Soldering Iron"),
            sparePartNeeded = "HUB75 Ribbon Cable or Spare Module",
            relatedGuideId = "rep_ic_rework",
        ),
        "clr_diag_vdrop" to DiagnosticNode.DiagnosisNode(
            nodeId = "clr_diag_vdrop",
            rootCauseTitle = "Low DC Voltage Turning White Pixels Pink/Red",
            faultyComponent = "Under-sized DC Wire / Overloaded SMPS",
            probabilityPct = 94,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "Blue & Green LEDs need ~3.1V forward voltage while Red needs ~2.0V — so low voltage drops Blue/Green first, creating pink tint and heat!",
            multimeterCheck = "Measure DC at module during 100% pure WHITE screen. Below 4.4V confirms voltage starvation.",
            fixSteps = listOf(
                "Reduce wall brightness temporarily to 40% to stop overheating.",
                "Measure SMPS output: if SMPS itself sags below 4.7V, it is overloaded — add another SMPS or move excess modules.",
                "If SMPS reads 5.0V but module reads <4.5V, thicken DC jumper wire (2.5mm²) and shorten wire run.",
            ),
            requiredTools = listOf("Digital Multimeter", "DC Wire Stripper"),
            sparePartNeeded = "2.5mm² Copper DC Jumper / Additional SMPS",
            relatedGuideId = "rep_smps_swap",
        ),
        "clr_diag_rcfg" to DiagnosticNode.DiagnosisNode(
            nodeId = "clr_diag_rcfg",
            rootCauseTitle = "Incorrect Module Color Channel Mapping (.RCFGX)",
            faultyComponent = "Receiver Card Configuration File",
            probabilityPct = 92,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Always click 'Save to Hardware' after loading a new configuration or settings revert on reboot.",
            multimeterCheck = "Software check — no multimeter needed.",
            fixSteps = listOf(
                "Connect controller laptop to NovaLCT/Colorlight -> Screen Configuration -> Receiving Card.",
                "Read back configuration from a healthy cabinet, then send to the mismatched cabinet.",
                "If replacing module with different PCB revision, run Smart Setup to verify RGB order (RGB vs RBG/BGR).",
            ),
            requiredTools = listOf("Laptop with NovaLCT / Colorlight"),
            sparePartNeeded = "Verified Backup .rcfgx File",
            relatedGuideId = "rep_rx_card",
        ),
        "clr_diag_calib" to DiagnosticNode.DiagnosisNode(
            nodeId = "clr_diag_calib",
            rootCauseTitle = "Mixed LED Bin Batch / Calibration Data Missing",
            faultyComponent = "Module Calibration EEPROM / Brightness Offset",
            probabilityPct = 88,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Check spare module batch stamp (on rear sticker) matches original wall shipment whenever possible.",
            multimeterCheck = "Compare DC voltage vs neighboring module (should match within ±0.05V).",
            fixSteps = listOf(
                "In NovaLCT, open Calibration -> 'Manage Coefficients' -> resend cabinet calibration table or adjust module RGB gain manually.",
                "Use 'Seam Brightness Correction' to blend replacement module luminance with neighbors.",
                "Order future spares from the same factory LED bin code.",
            ),
            requiredTools = listOf("Laptop with NovaLCT"),
            sparePartNeeded = "Same-Batch Spare Module",
        ),

        // ── 4. DEAD PIXELS & CATERPILLAR ──────────────────────────────────────
        "px_start" to DiagnosticNode.QuestionNode(
            nodeId = "px_start",
            prompt = "What defect pattern appears on the module?",
            inspectHint = "Set wall to solid dark gray (10%) then pure White to see stuck vs dead dots clearly.",
            options = listOf(
                DiagnosticOption("1 or 2 individual dead/dim LED dots", "Physical SMD LED bead fault", "px_diag_bead"),
                DiagnosticOption("Entire vertical column or horizontal row bright/dead", "Driver IC or Row MOSFET fault", "px_diag_caterpillar"),
                DiagnosticOption("Stuck glowing line spreading down column ('caterpillar')", "Shorted SMD LED diode pulling column", "px_diag_cat_short"),
            ),
        ),
        "px_diag_bead" to DiagnosticNode.DiagnosisNode(
            nodeId = "px_diag_bead",
            rootCauseTitle = "Damaged / Open SMD LED Bead",
            faultyComponent = "Single SMD RGB Diode (e.g., SMD2121 / SMD1921)",
            probabilityPct = 95,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Use low-temp solder paste & careful hot-air nozzle (280–320°C max) so nearby plastic masks don't melt.",
            multimeterCheck = "Diode-test mode: test R/G/B legs gently against common anode/cathode to confirm open diode.",
            fixSteps = listOf(
                "Remove plastic mask (unscrew tiny rear screws on outdoor modules; gently clear silicone waterproof potting if needed).",
                "Reflow solder damaged LED pads first (cold joint often mimics dead LED).",
                "Replace with exact same SMD bin size & orientation (chamfered corner = cathode/pin 1).",
                "Re-seal with thin clear silicone conformal coat on outdoor IP65 modules.",
            ),
            requiredTools = listOf("Hot-Air Rework Station", "Fine Tweezers", "Magnifier", "Flux"),
            sparePartNeeded = "Matching Bin SMD LED Beads",
            relatedGuideId = "rep_smd_led",
        ),
        "px_diag_caterpillar" to DiagnosticNode.DiagnosisNode(
            nodeId = "px_diag_caterpillar",
            rootCauseTitle = "Constant-Current Driver IC or Row Decoder Fault",
            faultyComponent = "Column Driver IC (ICN2037/MBI5124) or Row MOSFET (74HC138/4953)",
            probabilityPct = 88,
            severity = DiagnosticSeverity.MEDIUM,
            safetyWarning = "Disconnect module power fully before hot-air IC rework to prevent PCB trace lifting.",
            multimeterCheck = "Check for shorted output pins to GND or VCC on the affected column/row IC.",
            fixSteps = listOf(
                "For a DEAD horizontal row: trace the row MOSFET (e.g., 4953 / 7258) driving that row scan line.",
                "For a DEAD/BRIGHT vertical column: trace the constant-current column IC pin connected to that LED trace.",
                "Replace module on site for fast recovery; rework the SSOP/QFN IC on the service bench.",
            ),
            requiredTools = listOf("Hot-Air Station", "Multimeter", "Flux & Solder Wick"),
            sparePartNeeded = "Matching Driver IC or Row MOSFET",
            relatedGuideId = "rep_ic_rework",
        ),
        "px_diag_cat_short" to DiagnosticNode.DiagnosisNode(
            nodeId = "px_diag_cat_short",
            rootCauseTitle = "Shorted LED Diode ('Caterpillar' Column Fault)",
            faultyComponent = "Single Shorted SMD LED Pulling Entire Column Voltage",
            probabilityPct = 90,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Identify the ONE hot/dead pixel along the glowing line before removing any IC — usually replacing 1 LED fixes the entire column!",
            multimeterCheck = "Display solid dark red/blue: the pixel at the exact break/color change along the line is the shorted diode.",
            fixSteps = listOf(
                "Note the exact row where the bright vertical line changes color or turns completely dark.",
                "Remove ONLY that single suspect SMD LED bead first.",
                "Power-test module: the glowing vertical caterpillar line will vanish instantly; then solder a fresh LED.",
            ),
            requiredTools = listOf("Hot-Air Station", "Tweezers", "Optical Loupe"),
            sparePartNeeded = "1× Matching SMD LED Bead",
            relatedGuideId = "rep_smd_led",
        ),

        // ── 5. GHOSTING / GARBLED ─────────────────────────────────────────────
        "gst_start" to DiagnosticNode.QuestionNode(
            nodeId = "gst_start",
            prompt = "When does the ghosting or garbled image appear?",
            inspectHint = "Check if the distortion occurs across the whole wall after a firmware update or only on certain panels.",
            options = listOf(
                DiagnosticOption("Scrambled blocks / shifted halves on new wall or swapped RX", "Wrong RCFG scan/mapping file", "gst_diag_rcfg"),
                DiagnosticOption("Faint shadow trail above/below bright text on dark BG", "Low blanking / ghost-cancel setting", "gst_diag_blank"),
                DiagnosticOption("Random flashing static snow on a cabinet", "Bad receiver card or CLK/LAT ribbon", "gst_diag_clk"),
            ),
        ),
        "gst_diag_rcfg" to DiagnosticNode.DiagnosisNode(
            nodeId = "gst_diag_rcfg",
            rootCauseTitle = "Mismatched Receiving Card Configuration (.RCFGX)",
            faultyComponent = "Wrong Scan Mode, Chip Type, or Data Group Mapping",
            probabilityPct = 95,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Backup current working cabinet config BEFORE broadcasting changes to all cabinets.",
            multimeterCheck = "Software diagnostic via NovaLCT / Colorlight LEDVision.",
            fixSteps = listOf(
                "Read configuration directly from an undamaged identical cabinet in the same wall.",
                "Send that exact .rcfgx to the scrambled cabinet, then click 'Save to Hardware'.",
                "If all cabinets are new, run 'Smart Settings' step-by-step selecting exact scan ratio (e.g. 1/16, 1/32).",
            ),
            requiredTools = listOf("Laptop with NovaLCT / LEDVision"),
            sparePartNeeded = "Verified .rcfgx Config File",
            relatedGuideId = "rep_rx_card",
        ),
        "gst_diag_blank" to DiagnosticNode.DiagnosisNode(
            nodeId = "gst_diag_blank",
            rootCauseTitle = "Insufficient Blanking Time / Residual Charge Ghosting",
            faultyComponent = "Receiver Card Performance / Register Timing",
            probabilityPct = 86,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "Extreme timing tweaks may lower max brightness slightly — re-check visual uniformity.",
            multimeterCheck = "Verify 5V DC rail isn't high (>5.3V aggravates ghosting).",
            fixSteps = listOf(
                "Open NovaLCT -> Receiving Card -> 'Extended Attributes' / 'Performance Settings'.",
                "Increase 'Blanking Time' (Eliminate Ghosting Level) incrementally by +1 or +2 steps.",
                "Enable 'Lower-End Grayscale Optimization' and save configuration to hardware.",
            ),
            requiredTools = listOf("Controller Laptop"),
            sparePartNeeded = "None",
        ),
        "gst_diag_clk" to DiagnosticNode.DiagnosisNode(
            nodeId = "gst_diag_clk",
            rootCauseTitle = "Corrupted CLK/LAT Signal or Failing Receiver Card",
            faultyComponent = "HUB75 Ribbon (Pins 13–14) / Receiver Card FPGA",
            probabilityPct = 82,
            severity = DiagnosticSeverity.MEDIUM,
            safetyWarning = "Always discharge static electricity before handling bare receiver PCB.",
            multimeterCheck = "Verify 5.0V DC stability on receiver card; replace noisy SMPS if >100mV AC ripple.",
            fixSteps = listOf(
                "Replace HUB75 ribbons feeding the affected output port group.",
                "Move the ribbon to a spare HUB75 port on the receiver card to test if the port buffer died.",
                "Reflash firmware or swap the receiver card if noise affects all outputs.",
            ),
            requiredTools = listOf("ESD Wrist Strap", "Spare HUB75 Ribbon"),
            sparePartNeeded = "Receiver Card / HUB75 Ribbon",
            relatedGuideId = "rep_rx_card",
        ),

        // ── 6. NO SIGNAL ──────────────────────────────────────────────────────
        "sig_start" to DiagnosticNode.QuestionNode(
            nodeId = "sig_start",
            prompt = "Check the Sending Card / Video Processor front LCD screen:",
            inspectHint = "Check input resolution indicator and Ethernet port link indicators.",
            options = listOf(
                DiagnosticOption("Processor says 'No Input Signal'", "Video source / HDMI / DVI fault", "flk_diag_hdmi"),
                DiagnosticOption("Input OK on LCD, Wall still black", "Brightness 0%, Blackout ON, or Main Cat6", "sig_diag_out"),
                DiagnosticOption("Processor itself won't turn ON", "Mains AC / Internal processor fuse", "sig_diag_pwr"),
            ),
        ),
        "sig_diag_out" to DiagnosticNode.DiagnosisNode(
            nodeId = "sig_diag_out",
            rootCauseTitle = "Output Disabled, Zero Brightness, or Main Trunk Link Cut",
            faultyComponent = "Processor Screen Control / Main Cat6 or Fiber Link",
            probabilityPct = 91,
            severity = DiagnosticSeverity.LOW,
            safetyWarning = "None — verify physical fiber/Cat6 latches cleanly.",
            multimeterCheck = "LAN tester on main trunk cable from processor to Cabinet #1. Check green link/amber activity LEDs at RJ45.",
            fixSteps = listOf(
                "Check processor front panel: ensure 'BLACK' / 'FREEZE' mode is OFF and brightness is set > 20%.",
                "Swap the main Cat6/Fiber trunk cable feeding the FIRST cabinet on that Ethernet port.",
                "Verify cabinet port mapping in NovaLCT ('Screen Connection' topology) hasn't been cleared.",
            ),
            requiredTools = listOf("LAN Cable Tester", "Control Laptop", "Spare Fiber SFP if used"),
            sparePartNeeded = "Main Cat6 STP Cable or Fiber Patch Cord",
            relatedGuideId = "rep_cat6_crimp",
        ),
        "sig_diag_pwr" to DiagnosticNode.DiagnosisNode(
            nodeId = "sig_diag_pwr",
            rootCauseTitle = "Processor AC Power Fault or Internal Fuse Blown",
            faultyComponent = "Power Cord, UPS Outlet, or Processor Internal PSU",
            probabilityPct = 87,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "Unplug AC IEC cord before inspecting the fuse tray next to the socket.",
            multimeterCheck = "Measure AC outlet feeding control rack (must match 100–240V AC input).",
            fixSteps = listOf(
                "Plug processor directly into a verified live AC outlet (bypass faulty UPS/surge strip).",
                "Check glass fuse inside IEC inlet socket tray using continuity mode.",
                "Swap IEC power cord; if still dark, deploy backup processor immediately.",
            ),
            requiredTools = listOf("Multimeter", "Spare IEC Cord"),
            sparePartNeeded = "Spare Video Processor / T3.15A Fuse",
        ),

        // ── 7. POWER / BREAKER TRIP ───────────────────────────────────────────
        "pwr_start" to DiagnosticNode.QuestionNode(
            nodeId = "pwr_start",
            prompt = "Which breaker trips inside the main Distribution Box (DB)?",
            inspectHint = "Check whether it trips instantaneously on switch-ON (short circuit) or after 5–20 minutes (overload/thermal).",
            options = listOf(
                DiagnosticOption("RCCB / ELCB trips instantly", "Earth leakage / moisture / neutral fault", "pwr_diag_rccb"),
                DiagnosticOption("MCB trips instantaneously (loud pop/snap)", "Direct Live-Neutral short circuit", "pwr_diag_short"),
                DiagnosticOption("MCB trips after 5–20 min on bright content", "Overloaded breaker or loose terminal heat", "pwr_diag_overload"),
            ),
        ),
        "pwr_diag_rccb" to DiagnosticNode.DiagnosisNode(
            nodeId = "pwr_diag_rccb",
            rootCauseTitle = "Earth Leakage Current (Outdoor Moisture or Combined SMPS Filter)",
            faultyComponent = "Wet AC Joint / Failed SMPS Y-Cap / Over-sensitive 30mA RCCB",
            probabilityPct = 86,
            severity = DiagnosticSeverity.CRITICAL,
            safetyWarning = "CRITICAL SHOCK HAZARD. Do NOT bypass RCCB permanently! Isolate faulted branch before restoring power.",
            multimeterCheck = "Insulation resistance test (Megger 500V DC) between L/N and Earth on isolated branches (> 1 MΩ healthy).",
            fixSteps = listOf(
                "Turn OFF all branch MCBs, reset RCCB, then flip branch MCBs ON one by one to identify the exact leaking column.",
                "Inspect outdoor cabinet bottom vents, PowerCON sockets, and AC junction boxes for water condensation or insects.",
                "Large LED walls naturally leak 1–2mA per SMPS via EMI filters: upgrade outdoor main RCCB to 100mA Type-A if >15 SMPS share one RCCB.",
            ),
            requiredTools = listOf("Insulation Tester / Multimeter", "Insulated Gloves"),
            sparePartNeeded = "IP65 Junction Seals / 100mA RCCB Type-A",
        ),
        "pwr_diag_short" to DiagnosticNode.DiagnosisNode(
            nodeId = "pwr_diag_short",
            rootCauseTitle = "Hard Short Circuit on AC Feeder or SMPS Bridge Rectifier",
            faultyComponent = "Pinched AC Cable / Blown SMPS Input Stage",
            probabilityPct = 91,
            severity = DiagnosticSeverity.CRITICAL,
            safetyWarning = "DO NOT repeatedly re-close a breaker that snaps instantly — arc flash hazard!",
            multimeterCheck = "With ALL power OFF, measure Resistance L-to-N on each branch circuit. Any reading < 5Ω indicates a dead short.",
            fixSteps = listOf(
                "Leave main MCB OFF and unplug cabinet AC jumpers down the suspect column to isolate the exact shorted cabinet.",
                "Inspect for pinched AC wires under steel mounting bolts or charred SMPS input terminals.",
                "Replace shorted cable or blown SMPS; verify insulation resistance before re-energizing.",
            ),
            requiredTools = listOf("Digital Multimeter", "Flashlight", "Insulated Gloves"),
            sparePartNeeded = "Damaged SMPS / 2.5mm² Branch AC Cable",
            relatedGuideId = "rep_smps_swap",
        ),
        "pwr_diag_overload" to DiagnosticNode.DiagnosisNode(
            nodeId = "pwr_diag_overload",
            rootCauseTitle = "Thermal Overload or Undersized Feeder / Loose Lug",
            faultyComponent = "Undersized MCB / Over-loaded Phase / Loose DB Screw",
            probabilityPct = 88,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "Check breaker & cable temperatures with an IR thermometer — loose copper lugs glow hot above 75°C and cause fires.",
            multimeterCheck = "Clamp meter on each phase at 100% white brightness. Continuous current must stay ≤ 80% of MCB rating.",
            fixSteps = listOf(
                "Balance cabinet columns evenly across R, Y, and B phases on 3-phase feeds.",
                "Re-torque all DB busbar screws, neutral lugs, and MCB clamps to prevent resistive heating.",
                "Cap daytime brightness or upgrade breaker + cable gauge together (never upsize breaker without matching cable!).",
            ),
            requiredTools = listOf("Clamp Meter", "IR Thermometer", "Torque Screwdriver"),
            sparePartNeeded = "Properly Rated C-Curve MCB / Copper Lugs",
        ),

        // ── 8. OUTDOOR WATER / MOISTURE ───────────────────────────────────────
        "h2o_start" to DiagnosticNode.QuestionNode(
            nodeId = "h2o_start",
            prompt = "Where is moisture entering the outdoor LED cabinet?",
            inspectHint = "Never power up a visibly wet cabinet at full brightness immediately.",
            options = listOf(
                DiagnosticOption("Water droplets on front module mask / green rust pins", "Front gasket / silicone sealant failure", "h2o_diag_front"),
                DiagnosticOption("Dampness inside rear door near SMPS & RX card", "Worn rubber door seal or missing drip loop", "h2o_diag_rear"),
            ),
        ),
        "h2o_diag_front" to DiagnosticNode.DiagnosisNode(
            nodeId = "h2o_diag_front",
            rootCauseTitle = "Front Waterproof Gasket / Conformal Seal Breach",
            faultyComponent = "Module Perimeter Silicone Seal / Mask Glue",
            probabilityPct = 87,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "Disconnect AC power completely. Let wet PCBs dry thoroughly before applying 5V power.",
            multimeterCheck = "Check for white/green electrolytic corrosion between module PCB IC pins and power terminals.",
            fixSteps = listOf(
                "Remove affected module, rinse green corrosion gently with 99% isopropyl alcohol (IPA) and soft ESD brush.",
                "Dry completely with warm air blower (< 50°C) — never use a heat gun on hot setting.",
                "Re-seal cabinet front perimeter rubber gasket and apply UV-resistant neutral-cure silicone along top joints.",
                "After repair, run screen at 10% brightness for 2 hours ('dehumidify burn-in') before full brightness.",
            ),
            requiredTools = listOf("99% Isopropyl Alcohol", "ESD Brush", "Silicone Gun", "Air Blower"),
            sparePartNeeded = "Neutral-Cure Outdoor Silicone + Replacement Gasket",
            relatedGuideId = "rep_waterproof_seal",
        ),
        "h2o_diag_rear" to DiagnosticNode.DiagnosisNode(
            nodeId = "h2o_diag_rear",
            rootCauseTitle = "Rear Door Seal Failure / Cable Water Ingress (No Drip Loop)",
            faultyComponent = "Rear Door EPDM Gasket / Top Cable Gland",
            probabilityPct = 89,
            severity = DiagnosticSeverity.HIGH,
            safetyWarning = "Standing water near 230V AC SMPS terminals is an extreme electrocution risk. Lock out main DB before opening rear doors!",
            multimeterCheck = "Insulation check L-N to cabinet chassis (> 1 MΩ) after drying.",
            fixSteps = listOf(
                "Ensure all PowerCON/Cat6 cables form a U-shaped 'drip loop' below cabinet entry glands so rainwater drips off instead of flowing inside.",
                "Unclog bottom cabinet drain weep holes and clean rain louver mesh.",
                "Replace compressed/cracked EPDM door rubber gasket and tighten compression cam locks.",
                "Spray dielectric silicone grease lightly inside outdoor EtherCON/PowerCON plugs.",
            ),
            requiredTools = listOf("Dry Microfiber Cloths", "Silicone Gasket Tape", "Hex Keys"),
            sparePartNeeded = "EPDM Weatherproof Gasket / Cable Glands",
            relatedGuideId = "rep_waterproof_seal",
        ),
    )

    fun getNode(id: String): DiagnosticNode? = nodes[id]

    fun evaluateMultimeter(rail: MultimeterRailType, measuredVolts: Double): MultimeterResult {
        return when (rail) {
            MultimeterRailType.EARTH_NE -> when {
                measuredVolts <= 1.5 -> MultimeterResult(
                    status = MultimeterStatus.PASS,
                    headline = "Clean Ground (${format2(measuredVolts)}V AC)",
                    detail = "Neutral-to-Earth potential is ideal for sensitive LED receiver cards and video processors.",
                    action = "Safe to connect HDMI/DVI media servers and energize wall.",
                )
                measuredVolts <= 3.5 -> MultimeterResult(
                    status = MultimeterStatus.WARN,
                    headline = "Elevated Ground (${format2(measuredVolts)}V AC)",
                    detail = "Marginal floating earth — can cause faint humming, HDMI handshake drops, or sporadic flicker.",
                    action = "Inspect DB earth bus tightness and verify earth pit moisture/resistance (<2Ω).",
                )
                else -> MultimeterResult(
                    status = MultimeterStatus.FAIL,
                    headline = "DANGEROUS Floating Earth (${format2(measuredVolts)}V AC)",
                    detail = "High risk of shock on metal cabinets, blown HDMI ports, and severe screen flicker.",
                    action = "STOP — Isolate AC feed immediately and inspect earthing rod & neutral bond.",
                )
            }
            else -> when {
                measuredVolts in rail.minOk..rail.maxOk -> MultimeterResult(
                    status = MultimeterStatus.PASS,
                    headline = "Healthy Rail (${format2(measuredVolts)}V)",
                    detail = "Voltage is comfortably within tolerance (${format2(rail.minOk)}V – ${format2(rail.maxOk)}V).",
                    action = "Power rail OK. If display still glitches, inspect data cables (HUB75/Cat6) or RCFG file.",
                )
                measuredVolts > rail.maxOk -> MultimeterResult(
                    status = MultimeterStatus.FAIL,
                    headline = "OVER-VOLTAGE (${format2(measuredVolts)}V)",
                    detail = "Exceeds safe upper limit (${format2(rail.maxOk)}V)! Risk of overheating or killing driver ICs / LEDs.",
                    action = "Power down or trim SMPS +V ADJ potentiometer down to ${format1(rail.targetVolts)}V immediately.",
                )
                measuredVolts >= rail.warnLow -> MultimeterResult(
                    status = MultimeterStatus.WARN,
                    headline = "Voltage Sag / Drop (${format2(measuredVolts)}V)",
                    detail = "Low rail causes pink/red tint on white screens and random module flicker under heavy load.",
                    action = "Check DC jumper thickness, tighten screw lugs, or relieve overloaded SMPS modules.",
                )
                measuredVolts < 0.3 -> MultimeterResult(
                    status = MultimeterStatus.FAIL,
                    headline = "Dead / Zero Output (${format2(measuredVolts)}V)",
                    detail = "No voltage detected at test point.",
                    action = "Verify upstream breaker/AC input, check fuse, or swap failed SMPS / broken wire.",
                )
                else -> MultimeterResult(
                    status = MultimeterStatus.FAIL,
                    headline = "CRITICAL Under-Voltage (${format2(measuredVolts)}V)",
                    detail = "Far below operating threshold — receiver cards will reboot loop and modules will black out.",
                    action = "Disconnect load immediately to test SMPS open-circuit voltage; check for short circuit.",
                )
            }
        }
    }

    private fun format1(v: Double): String = String.format(java.util.Locale.US, "%.1f", v)
    private fun format2(v: Double): String = String.format(java.util.Locale.US, "%.2f", v)
}
