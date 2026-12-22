// ============================================================================
// AIRSOFTHQ TARS — TAPA TRASERA PROTECTORA Y PERSONALIZABLE (CHASIS V4)
// ============================================================================
// TARS = Tactical Airsoft Radar System (ecosistema AirsoftHQ.net)
//
// Compatibilidad 100% directa con docs/3dDesign.scad (sin modificar ni reimprimir
// el chasis principal). Configurable en DOS modos 100% imprimibles SIN SOPORTES:
//
//   1) assembly_mode = "two_piece" (RECOMENDADO PARA RELIEVE POSITIVO):
//      - Pieza A (bastidor con clips): marco perimetral esqueletizado + X central
//        + apoyo USB-C (~50% menos material), imprime BOCA ABAJO (0 soportes, 0 puentes).
//      - Pieza B (placa frontal):  imprime BOCA ARRIBA (100% plana detrás, 0 soportes)
//        con el logo AirsoftHQ + TARS + marco perimetral en RELIEVE POSITIVO (+0.6 mm)
//        súper nítido. Permite cambio manual de filamento en Z = 1.4 mm (sin AMS) y
//        que cualquier jugador imprima en ~8 min solo su placa personalizada.
//      - Ambas piezas llevan 4 taladros de centrado Ø 2.05 mm para usar trocitos de
//        filamento de 1.75 mm como pasadores guía + 2 gotas de cianoacrilato o cinta 3M.
//
//   2) assembly_mode = "one_piece" (MONOBLOQUE BOCA ABAJO, SIN PEGAR):
//      - relief_mode = "deboss": cara exterior 100% plana en la cama (Z=0) con el logo
//        en BAJORRELIEVE (0.6 mm) y los clips creciendo hacia arriba (0 soportes).
//      - relief_mode = "flush_multicolor": igual de plana en Z=0 pero preparada para
//        exportar piezas separadas (AMS / MMU multicolor).
//      - badge_mode = "blank": tapa completamente lisa lista para repartir en STL.
// ============================================================================

/* [1. Modo de Construcción e Impresión] */
// two_piece = base boca abajo + placa en relieve boca arriba (0 soportes) | one_piece = 1 pieza boca abajo (deboss o AMS)
assembly_mode = "two_piece"; // ["two_piece", "one_piece"]

// preview_rear = vista frontal ensamblada | print_plate = listo para exportar STL (0 soportes) | chassis_fit = encaje en chasis fantasma
view_mode = "print_plate"; // ["preview_rear", "print_plate", "chassis_fit"]

// Diseño de la cara exterior
badge_mode = "airsofthq_tars"; // ["airsofthq_tars", "blank", "custom_text", "tars_only"]

// Nivel de detalle del logo AirsoftHQ (con boquilla 0.4 mm activar Arachne; usar "bold_text" si buscas máxima simplicidad)
logo_detail = "full"; // ["full", "bold_text"]

// Estilo de relieve:
//   emboss           = relieve positivo hacia arriba (ideal con assembly_mode = "two_piece")
//   deboss           = bajorrelieve hacia dentro (ideal con assembly_mode = "one_piece" boca abajo)
//   flush_multicolor = al ras para AMS/MMU multicolor (exportar con export_part)
relief_mode = "emboss"; // ["emboss", "deboss", "flush_multicolor"]

// Marco perimetral táctico en relieve alrededor del borde (recomendado en emboss; protege el logo y enmarca el cambio de color)
include_border_rim = true;

// Pieza a exportar ("all" = todo; en two_piece puedes exportar "base_only" o "plate_only"; en AMS usar color_*)
export_part = "all"; // ["all", "base_only", "plate_only", "cap_body", "color_white", "color_orange", "color_grey"]

/* [2. Personalización de Texto (solo si badge_mode == "custom_text")] */
custom_line1      = "EQUIPO ALPHA";
custom_line1_size = 5.2;
custom_line2      = "TARS";
custom_line2_size = 8.5;
custom_show_bar   = true;

/* [3. Ajustes de Imprimibilidad (Boquilla 0.4 mm) y Tolerancias PETG] */
// Engrosamiento suave de soldados/estelas para impresión limpia con boquilla 0.4 mm (0.10-0.15 mm recomendado en relieve)
nozzle_thickening = 0.12; // [0.00:0.02:0.24]

// Profundidad/altura del relieve o bajorrelieve (mm; 0.6 mm = 3 capas de 0.20 mm)
relief_depth = 0.6; // [0.4:0.2:1.2]

// Ancho del marco perimetral protector en relieve (mm)
rim_width = 1.8; // [1.2:0.2:2.8]

// Holgura de encaje al chasis en PETG (0.20 = firme; subir a 0.25-0.30 si entra demasiado justo)
fit_tol = 0.20; // [0.10:0.05:0.40]

// Espesor placa en modo one_piece (mm; >= 2.6 mm deja >= 2.0 mm sólidos anti-BB bajo bajorrelieve)
one_piece_t = 2.8; // [2.4:0.2:4.0]

// Espesor base trasera en modo two_piece (mm; imprime boca abajo)
two_piece_base_t = 1.6; // [1.4:0.2:2.4]

// Espesor placa frontal en modo two_piece (mm; imprime boca arriba + relief_depth)
two_piece_plate_t = 1.4; // [1.2:0.2:2.2]

// Aligerar la base trasera en two_piece (solo contorno perimetral + X central + apoyo USB-C; ahorra ~50% material)
two_piece_skeleton_base = true;

// Ancho del contorno perimetral y de los nervios en X de la base esqueletizada (mm)
skeleton_frame_w = 4.8; // [3.6:0.4:7.0]
skeleton_x_w     = 4.0; // [2.8:0.4:6.0]

// Incluir 4 taladros guía Ø 2.05 mm para centrar las 2 piezas con trozos de filamento 1.75 mm
two_piece_filament_pins = true;

// Longitud y espesor de los clips elásticos laterales (espesor <= 2.5 mm queda a ras de las orejas)
clip_len = 8.5;  // [6.0:0.5:12.0]
clip_t   = 2.4;  // [1.8:0.2:2.6]
clip_nib = 0.30; // [0.00:0.05:0.50]

// Elementos adicionales de retención y sellado
include_usb_plug     = true; // Tapón anti-polvo en ventana USB-C
include_dovetail_key = true; // Lengüeta en extremo libre (2.0 mm) de la cola de milano
include_top_lip      = true; // Pestaña superior centrada sobre top_lid para retirar con el pulgar

/* [4. Medidas Sincronizadas con docs/3dDesign.scad (No tocar salvo cambio de chasis)] */
inner_w = 43.0;
inner_l = 84.0;
inner_h = 46.0;
wall    = 2.5;
floor_t = 6.5;
lid_t   = 4.0;
hel_x   = 17.7;
hel_w   = 25.0;
hel_z   = 35.5;

// Derivadas exactas de 3dDesign.scad
cx      = inner_w / 2;                      // 21.5 mm
y_rear  = inner_l + wall;                   // 86.5 mm (plano trasero común de main_chassis + top_lid)
z_mid   = (inner_h + lid_t - floor_t) / 2;  // 21.75 mm
w_mid   = inner_w / 2 + wall;               // 24.0 mm (semiancho cintura -> 48.0 mm)
w_lug   = w_mid + 3.3;                      // 27.3 mm (semiancho orejas  -> 54.6 mm)
pin_pts = [[-22.5, 44.5], [22.5, 44.5], [-22.5, -1.5], [22.5, -1.5]]; // 4 esquinas libres de USB y cola de milano

$fn = 36;

// ============================================================================
// SELECTOR PRINCIPAL DE RENDERIZADO
// ============================================================================
if (assembly_mode == "two_piece") {
    render_two_piece();
} else {
    render_one_piece();
}

// ============================================================================
// MODO A: DOS PIEZAS (BASE BOCA ABAJO + PLACA EN RELIEVE BOCA ARRIBA, 0 SOPORTES)
// ============================================================================
module render_two_piece() {
    if (view_mode == "preview_rear") {
        // Ensambladas de pie mirando hacia el espectador
        translate([0, 0, floor_t])
            rotate([0, 0, 180])
                translate([-cx, -y_rear, 0]) {
                    if (export_part == "all" || export_part == "base_only")
                        color("DimGray") two_piece_base_chassis();
                    if (export_part != "base_only")
                        two_piece_plate_chassis();
                }
    }
    else if (view_mode == "print_plate") {
        // Dos piezas lado a lado en su orientación ÓPTIMA (0 soportes, 0 puentes):
        //   Izquierda: base con clips BOCA ABAJO (cara lisa en Z=0, clips hacia +Z)
        //   Derecha:   placa frontal BOCA ARRIBA (cara trasera lisa en Z=0, relieve hacia +Z)
        sep = (export_part == "all") ? 32.0 : 0.0;

        if (export_part == "all" || export_part == "base_only") {
            translate([-sep, 0, 0])
                translate([-cx, -z_mid, y_rear + two_piece_base_t])
                    rotate([-90, 0, 0])
                        color("DimGray") two_piece_base_chassis();
        }
        if (export_part != "base_only") {
            translate([sep, 0, 0])
                two_piece_plate_for_print();
        }
    }
    else if (view_mode == "chassis_fit") {
        translate([-cx, -y_rear + 15, floor_t]) {
            if (export_part == "all" || export_part == "base_only")
                color("DimGray") two_piece_base_chassis();
            if (export_part != "base_only")
                two_piece_plate_chassis();
            %ghost_chassis_rear_section();
        }
    }
}

// Pieza 1 (two_piece): Bastidor estructural con clips, tapón USB-C, cola de milano y pestaña superior
module two_piece_base_chassis() {
    difference() {
        union() {
            on_rear_face(y_rear)
                linear_extrude(height = two_piece_base_t) {
                    if (two_piece_skeleton_base) {
                        two_piece_skeleton_2d();
                    } else {
                        rear_silhouette_2d();
                    }
                }
            side_clips();
            if (include_usb_plug)     usb_dust_plug();
            if (include_dovetail_key) dovetail_registration_key();
            if (include_top_lip)      top_retaining_lip(two_piece_base_t);
        }
        // 4 taladros pasantes Ø 2.05 mm para pasadores guía de filamento 1.75 mm
        if (two_piece_filament_pins) {
            on_rear_face(y_rear - 0.5)
                linear_extrude(height = two_piece_base_t + 1.0)
                    for (p = pin_pts)
                        translate(p) circle(d = 2.05, $fn = 20);
        }
    }
}

// Perfil 2D esqueletizado de la base (contorno + X central + refuerzo pasadores + apoyo tapón USB-C)
module two_piece_skeleton_2d() {
    usb_rx = cx - (hel_x + hel_w / 2); // -8.7 mm (lado +X del chasis visto desde atrás)
    usb_rz = hel_z - 0.5 + 3.4;        // 38.4 mm

    intersection() {
        rear_silhouette_2d();
        union() {
            // 1. Contorno perimetral continuo (soporta clips laterales, pestaña superior y cola de milano)
            difference() {
                rear_silhouette_2d();
                offset(delta = -skeleton_frame_w) rear_silhouette_2d();
            }

            // 2. Cruz en X central conectando las 4 esquinas para rigidez torsional y superficie de pegado
            for (s = [-1, 1]) {
                hull() {
                    translate([ s * 22.5, -1.5]) circle(d = skeleton_x_w, $fn = 20);
                    translate([-s * 22.5, 44.5]) circle(d = skeleton_x_w, $fn = 20);
                }
            }

            // 3. Refuerzos circulares alrededor de los 4 taladros guía de filamento
            if (two_piece_filament_pins) {
                for (p = pin_pts)
                    translate(p) circle(d = 6.2, $fn = 20);
            }

            // 4. Apoyo sólido tras el tapón USB-C (enlazado al borde superior y al brazo de la X)
            if (include_usb_plug) {
                translate([usb_rx - 7.0, usb_rz - 4.4])
                    square([14.0, (inner_h + lid_t) - (usb_rz - 4.4)]);
            }
        }
    }
}

// Pieza 2 (two_piece) en posición ensamblada sobre la base
module two_piece_plate_chassis() {
    on_rear_face(y_rear + two_piece_base_t)
        two_piece_plate_local();
}

// Pieza 2 (two_piece) tumbada BOCA ARRIBA en Z = 0 (centro en [0,0], lista para imprimir 0 soportes)
module two_piece_plate_for_print() {
    translate([0, -z_mid, 0])
        two_piece_plate_local();
}

// Geometría local de la placa frontal (cara trasera en z = 0, cara frontal en z = two_piece_plate_t)
module two_piece_plate_local() {
    show_body = (export_part == "all" || export_part == "plate_only" || export_part == "cap_body");

    if (show_body) {
        color("SlateGray")
        difference() {
            // Placa base con ligero chaflán perimetral superior para estética táctica
            linear_extrude(height = two_piece_plate_t)
                rear_silhouette_2d();

            // 4 taladros ciegos traseros (prof. 0.9 mm -> deja >= 0.5 mm sólidos invisibles por delante)
            if (two_piece_filament_pins) {
                translate([0, 0, -0.1])
                    linear_extrude(height = min(0.95, two_piece_plate_t - 0.5) + 0.1)
                        for (p = pin_pts)
                            translate(p) circle(d = 2.05, $fn = 20);
            }

            // En deboss o flush_multicolor restamos el logo de la cara frontal
            if (badge_mode != "blank" && (relief_mode == "deboss" || relief_mode == "flush_multicolor")) {
                translate([0, 0, two_piece_plate_t - relief_depth])
                    linear_extrude(height = relief_depth + 0.2)
                        badge_graphics_2d("all", use_thickening = false);
            }
        }
    }

    // Relieve positivo (emboss) o insertos multicolor (flush_multicolor) sobre la placa
    if (badge_mode != "blank" && relief_mode != "deboss") {
        z0 = (relief_mode == "emboss") ? (two_piece_plate_t - 0.15) : (two_piece_plate_t - relief_depth);
        hz = (relief_mode == "emboss") ? (relief_depth + 0.15)      : relief_depth;
        th = (relief_mode == "emboss");

        // Marco perimetral protector en relieve (solo en emboss)
        if (relief_mode == "emboss" && include_border_rim && (export_part == "all" || export_part == "plate_only" || export_part == "color_orange")) {
            color("DarkOrange")
                translate([0, 0, z0])
                    linear_extrude(height = hz)
                        difference() {
                            rear_silhouette_2d();
                            offset(delta = -rim_width) rear_silhouette_2d();
                        }
        }
        if (export_part == "all" || export_part == "plate_only" || export_part == "color_orange") {
            color("DarkOrange")
                translate([0, 0, z0])
                    linear_extrude(height = hz)
                        badge_graphics_2d("orange", use_thickening = th);
        }
        if (export_part == "all" || export_part == "plate_only" || export_part == "color_grey") {
            color("Silver")
                translate([0, 0, z0])
                    linear_extrude(height = hz)
                        badge_graphics_2d("grey", use_thickening = th);
        }
        if (export_part == "all" || export_part == "plate_only" || export_part == "color_white") {
            color("White")
                translate([0, 0, z0])
                    linear_extrude(height = hz)
                        badge_graphics_2d("white", use_thickening = th);
        }
    }
}

// ============================================================================
// MODO B: UNA SOLA PIEZA MONOBLOQUE (BOCA ABAJO SIN SOPORTES EN DEBOSS / AMS)
// ============================================================================
module render_one_piece() {
    if (view_mode == "preview_rear") {
        translate([0, 0, floor_t])
            rotate([0, 0, 180])
                translate([-cx, -y_rear, 0])
                    one_piece_selected();
    }
    else if (view_mode == "print_plate") {
        // Boca abajo en Z = 0 (cara frontal plana apoyada en cama, clips hacia +Z)
        // Nota: en deboss, flush_multicolor y blank apoya 100% plana sin soportes ni puentes grandes.
        z_lift = (relief_mode == "emboss" && badge_mode != "blank") ? relief_depth : 0.0;
        translate([-cx, -z_mid, y_rear + one_piece_t + z_lift])
            rotate([-90, 0, 0])
                one_piece_selected();
    }
    else if (view_mode == "chassis_fit") {
        translate([-cx, -y_rear + 15, floor_t]) {
            one_piece_selected();
            %ghost_chassis_rear_section();
        }
    }
}

module one_piece_selected() {
    if (export_part == "all" || export_part == "base_only" || export_part == "plate_only") {
        color("DimGray") one_piece_body();
        if (badge_mode != "blank" && (relief_mode == "emboss" || relief_mode == "flush_multicolor")) {
            color("DarkOrange") one_piece_inlay("orange");
            color("Silver")     one_piece_inlay("grey");
            color("White")      one_piece_inlay("white");
        }
    } else if (export_part == "cap_body") {
        color("DimGray") one_piece_body();
    } else if (export_part == "color_white") {
        color("White") one_piece_inlay("white");
    } else if (export_part == "color_orange") {
        color("DarkOrange") one_piece_inlay("orange");
    } else if (export_part == "color_grey") {
        color("Silver") one_piece_inlay("grey");
    }
}

module one_piece_body() {
    difference() {
        union() {
            on_rear_face(y_rear)
                linear_extrude(height = one_piece_t)
                    rear_silhouette_2d();
            side_clips();
            if (include_usb_plug)     usb_dust_plug();
            if (include_dovetail_key) dovetail_registration_key();
            if (include_top_lip)      top_retaining_lip(one_piece_t);
        }

        if (badge_mode != "blank" && (relief_mode == "deboss" || relief_mode == "flush_multicolor")) {
            on_rear_face(y_rear + one_piece_t - relief_depth)
                linear_extrude(height = relief_depth + 0.2)
                    badge_graphics_2d("all", use_thickening = false);
        }
    }
}

module one_piece_inlay(layer_name) {
    if (badge_mode != "blank") {
        y0 = (relief_mode == "emboss") ? (y_rear + one_piece_t - 0.15) : (y_rear + one_piece_t - relief_depth);
        he = (relief_mode == "emboss") ? (relief_depth + 0.15)         : relief_depth;
        th = (relief_mode == "emboss");

        on_rear_face(y0)
            linear_extrude(height = he) {
                badge_graphics_2d(layer_name, use_thickening = th);
                if (relief_mode == "emboss" && include_border_rim && layer_name == "orange") {
                    difference() {
                        rear_silhouette_2d();
                        offset(delta = -rim_width) rear_silhouette_2d();
                    }
                }
            }
    }
}

// ============================================================================
// SILUETA 2D EXACTA DE LA CARA TRASERA (main_chassis + top_lid en Y = 86.5)
// ============================================================================
module rear_silhouette_2d() {
    polygon(points = [
        [-w_lug, -floor_t],
        [ w_lug, -floor_t],
        [ w_lug,  3.5],
        [ w_mid,  6.8],
        [ w_mid,  inner_h - 13.8],
        [ w_lug,  inner_h - 10.5],
        [ w_lug,  inner_h + lid_t],
        [-w_lug,  inner_h + lid_t],
        [-w_lug,  inner_h - 10.5],
        [-w_mid,  inner_h - 13.8],
        [-w_mid,  6.8],
        [-w_lug,  3.5]
    ]);
}

// Transformación estándar de 2D (rx izq->der viendo desde atrás, rz = Z) al plano trasero +Y
module on_rear_face(y_plane) {
    translate([cx, y_plane, 0])
        rotate([90, 0, 180])
            children();
}

// ============================================================================
// ELEMENTOS DE RETENCIÓN Y ENCAJE (IMPRIMEN HACIA +Z SIN SOPORTES)
// ============================================================================
module side_clips() {
    z0 = 9.0;
    z1 = 29.5;
    zh = z1 - z0;

    for (side = [-1, 1]) {
        x_in  = (side < 0) ? (-wall - fit_tol) : (inner_w + wall + fit_tol);
        x_out = (side < 0) ? (x_in - clip_t)   : (x_in + clip_t);
        x_nib = (side < 0) ? (x_in + clip_nib) : (x_in - clip_nib);

        translate([0, 0, z0])
            linear_extrude(height = zh)
                polygon(points = [
                    [x_out, y_rear + 0.2],
                    [x_in,  y_rear + 0.2],
                    [x_in,  y_rear - clip_len + 2.6],
                    [x_nib, y_rear - clip_len + 1.6],
                    [x_nib, y_rear - clip_len + 1.0],
                    [x_in,  y_rear - clip_len],
                    [x_out, y_rear - clip_len]
                ]);
    }
}

module usb_dust_plug() {
    // Ventana USB-C en 3dDesign.scad: X = hel_x+hel_w/2 ± 6.0 (24.2..36.2), Z = 35.0..41.8
    // Profundidad 1.6 mm dentro de la pared de 2.5 mm -> deja 0.9 mm libres antes del conector Heltec
    usb_cx = hel_x + hel_w / 2;
    usb_cz = hel_z - 0.5 + 3.4;
    pw     = 12.0 - 2 * fit_tol;
    ph     = 6.8  - 2 * fit_tol;
    pd     = 1.6;
    ch     = 0.45;

    hull() {
        translate([usb_cx - pw/2, y_rear - (pd - 0.5), usb_cz - ph/2])
            cube([pw, pd - 0.5 + 0.2, ph]);
        translate([usb_cx - (pw/2 - ch), y_rear - pd, usb_cz - (ph/2 - ch)])
            cube([pw - 2*ch, 0.2, ph - 2*ch]);
    }
}

module dovetail_registration_key() {
    // Cola de milano en main_chassis (Y = 84.5..86.5 queda libre tras el shoe_y0+shoe_l = 84.5)
    key_d    = 1.4;
    inset    = 0.45;
    bot_half = 8.5  - inset;
    top_half = 11.5 - inset;
    z_bot    = -floor_t + 0.2;
    z_knee   = -floor_t + 1.3;
    z_top    = -2.2 - 0.45;

    hull() {
        translate([cx, y_rear + 0.2, 0])
            rotate([90, 0, 0])
                linear_extrude(height = key_d - 0.3)
                    polygon([
                        [-bot_half, z_bot],
                        [ bot_half, z_bot],
                        [ bot_half, z_knee],
                        [ top_half, z_top],
                        [-top_half, z_top],
                        [-bot_half, z_knee]
                    ]);
        translate([cx, y_rear - key_d + 0.2, 0])
            rotate([90, 0, 0])
                linear_extrude(height = 0.2)
                    offset(delta = -0.35)
                        polygon([
                            [-bot_half, z_bot],
                            [ bot_half, z_bot],
                            [ bot_half, z_knee],
                            [ top_half, z_top],
                            [-top_half, z_top],
                            [-bot_half, z_knee]
                        ]);
    }
}

module top_retaining_lip(back_t) {
    // Centrada sobre top_lid (X = 11.5..31.5, 14 mm libres hasta los tornillos M3 de las esquinas)
    lip_w = 20.0;
    lip_t = 2.0;
    lip_d = 5.0;
    z_top = inner_h + lid_t + fit_tol;

    translate([cx - lip_w/2, 0, 0])
        rotate([90, 0, 90])
            linear_extrude(height = lip_w)
                polygon(points = [
                    [y_rear + back_t,       z_top - 0.4],
                    [y_rear + back_t,       z_top + lip_t - 0.6],
                    [y_rear + back_t - 0.6, z_top + lip_t],
                    [y_rear - lip_d + 0.6,  z_top + lip_t],
                    [y_rear - lip_d,        z_top + lip_t - 0.6],
                    [y_rear - lip_d,        z_top + 0.3],
                    [y_rear - lip_d + 0.5,  z_top],
                    [y_rear,                z_top],
                    [y_rear + 0.4,          z_top - 0.4]
                ]);
}

// ============================================================================
// COMPOSICIÓN GRÁFICA 2D (AIRSOFTHQ + TARS / CUSTOM TEXT / TARS ONLY)
// ============================================================================
module badge_graphics_2d(layer_filter = "all", use_thickening = false) {
    th = use_thickening ? nozzle_thickening : 0.0;

    if (badge_mode == "airsofthq_tars") {
        if (logo_detail == "full") {
            if (layer_filter == "all" || layer_filter == "orange") {
                translate([0, 31.8]) {
                    offset(delta = th) airsofthq_layer_trails();
                    airsofthq_layer_hq();
                }
                polygon(points = [[-18.0, 17.5], [18.0, 17.5], [17.0, 18.7], [-17.0, 18.7]]);
            }
            if (layer_filter == "all" || layer_filter == "grey") {
                translate([0, 31.8])
                    offset(delta = th) airsofthq_layer_soldiers();
            }
            if (layer_filter == "all" || layer_filter == "white") {
                translate([0, 31.8])
                    airsofthq_layer_airsoft();
                translate([0, 4.2])
                    tars_wordmark_2d();
            }
        } else {
            // Versión "bold_text": solo AIRSOFT + HQ ampliado (100% robusto para cualquier boquilla 0.4 mm)
            if (layer_filter == "all" || layer_filter == "orange") {
                translate([0, 36.5]) scale([1.05, 1.05])
                    airsofthq_layer_hq();
                polygon(points = [[-18.5, 21.0], [18.5, 21.0], [17.5, 22.3], [-17.5, 22.3]]);
            }
            if (layer_filter == "all" || layer_filter == "white") {
                translate([0, 36.5]) scale([1.05, 1.05])
                    airsofthq_layer_airsoft();
                translate([0, 7.0])
                    tars_wordmark_2d();
            }
        }
    }
    else if (badge_mode == "tars_only") {
        if (layer_filter == "all" || layer_filter == "orange") {
            polygon(points = [[-18.0, 17.5], [18.0, 17.5], [17.0, 18.7], [-17.0, 18.7]]);
        }
        if (layer_filter == "all" || layer_filter == "white") {
            translate([0, 4.2])
                tars_wordmark_2d();
        }
    }
    else if (badge_mode == "custom_text") {
        if (layer_filter == "all" || layer_filter == "white") {
            if (custom_line1 != "")
                translate([0, 31.0])
                    text(custom_line1, size = custom_line1_size, halign = "center", valign = "center");
            if (custom_line2 != "")
                translate([0, 11.0])
                    text(custom_line2, size = custom_line2_size, halign = "center", valign = "center");
        }
        if ((layer_filter == "all" || layer_filter == "orange") && custom_show_bar) {
            polygon(points = [[-18.0, 21.0], [18.0, 21.0], [17.0, 22.2], [-17.0, 22.2]]);
        }
    }
}

// ============================================================================
// GEOMETRÍA VECTORIAL NATIVA: LOGO AIRSOFTHQ (39.4 x 19.9 mm) + TARS
// ============================================================================
module airsofthq_layer_soldiers() {
    polygon(points=[[4.65,9.76],[5.05,9.6],[5.11,9.2],[4.96,9],[5.57,8.5],[5.83,8.03],[5.84,7.78],[5.67,7.63],[5.49,7.67],[5.27,7.2],[5.48,6.58],[5.36,6.11],[5.21,6],[5.16,4.85],[5,4.58],[5.1,4.02],[4.7,4.02],[4.63,4.42],[4.31,4.36],[4.32,4.85],[3.96,6.05],[4.05,7.04],[3.97,7.09],[3.63,6.74],[3.33,6.63],[3.23,6.88],[3.79,7.37],[3.69,7.62],[3.76,8.35],[4.12,8.82],[4.47,9],[4.37,9.46],[4.49,9.71]]);
    polygon(points=[[-4.68,9.83],[-4.53,9.61],[-4.63,9.1],[-4.33,9.03],[-3.86,8.35],[-3.8,7.68],[-3.89,7.37],[-3.58,6.95],[-3.39,6.88],[-3.47,6.74],[-3.29,6.56],[-3.84,6.8],[-4.07,7.04],[-4.15,6.98],[-4.11,6.05],[-4.48,4.95],[-4.49,4.33],[-4.78,4.42],[-4.91,4.02],[-5.26,4.02],[-5.16,4.48],[-5.37,5],[-5.37,5.89],[-5.57,6.17],[-5.68,6.68],[-5.67,6.83],[-5.49,6.9],[-5.48,7.31],[-5.64,7.72],[-6.05,7.94],[-5.73,8.77],[-5.17,9.15],[-5.31,9.42],[-5.2,9.81],[-5,9.93]]);
    polygon(points=[[9.05,0.09],[9.04,1.13],[8.73,1.66],[8.51,2.7],[8.51,3.48],[8.67,4.11],[8.61,4.57],[8.26,4.63],[7.63,4.26],[7.19,3.81],[7.06,3.76],[7.05,3.85],[7.72,4.49],[7.63,4.84],[7.87,4.8],[8.24,5.12],[7.94,5.63],[8.05,6.51],[8.47,7.35],[8.89,7.77],[9.18,7.79],[9.39,8.05],[9.2,8.72],[9.47,9.29],[10.09,9.35],[10.34,9.18],[10.5,8.36],[10.31,8.24],[10.25,7.95],[11.07,7.46],[11.33,7.14],[11.8,6.25],[11.81,5.89],[11.54,5.59],[11.14,5.62],[11.02,5.12],[10.77,4.9],[10.87,4.64],[10.83,4.07],[11.12,4.15],[11.19,3.96],[10.97,2.97],[10.72,2.95],[10.61,2.59],[10.56,0.81],[10.3,0.45],[10.44,-0.33],[9.78,-0.33],[9.72,0.08],[9.82,0.65],[9.66,0.91],[9.45,0.09],[9.66,2.81],[9.51,2.38],[9.57,1.35],[9.71,1.35],[9.82,1.81],[9.77,2.75]], paths=[[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51],[52,53,54,55,56,57]]);
    polygon(points=[[-8.79,9.13],[-8.62,8.67],[-8.83,8.2],[-8.71,7.84],[-8.31,7.77],[-7.79,7.19],[-7.53,6.67],[-7.31,5.74],[-7.67,5.12],[-7.4,4.86],[-7.06,4.84],[-7.19,4.54],[-6.47,3.85],[-6.62,3.81],[-7.69,4.63],[-8.03,4.57],[-8.09,3.9],[-7.94,3.38],[-7.94,2.7],[-8.21,1.56],[-8.46,1.18],[-8.41,0.34],[-8.52,0.09],[-8.87,0.09],[-8.99,0.29],[-9,0.8],[-9.13,0.85],[-9.25,0.65],[-9.21,-0.33],[-9.87,-0.38],[-9.72,0.39],[-10.03,0.92],[-10.09,2.65],[-10.15,2.95],[-10.44,3.02],[-10.66,3.96],[-10.55,4.15],[-10.31,4.12],[-10.24,4.85],[-10.49,5.17],[-10.57,5.52],[-11.18,5.7],[-11.29,5.95],[-11.12,6.51],[-10.55,7.4],[-9.68,7.95],[-9.73,8.24],[-9.97,8.37],[-9.76,9.24],[-9.56,9.35],[-9.09,9.35],[-9.1,2.95],[-9.24,2.64],[-9.25,1.81],[-9.18,1.29],[-9.03,1.33],[-8.93,2.33]], paths=[[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50],[51,52,53,54,55,56]]);
}

module airsofthq_layer_trails() {
    polygon(points=[[-6.06,6.93],[-5.74,5.89],[-5.75,5.49],[-6.69,4.91],[-6.98,5.07],[-7.26,5.27],[-7.05,5.68],[-7.19,6.41]]);
    polygon(points=[[17.63,-0.39],[17.52,-0.54],[17.16,-0.45],[16.95,-0.55],[15.27,-0.45],[14.54,-0.55],[14.07,-0.39],[13.75,-0.55],[13.4,-0.49],[12.59,0.02],[12.19,-0.23],[11.41,0.09],[11.14,0.3],[10.82,0.97],[10.88,2.53],[11.08,2.7],[11.39,2.64],[16,1.06],[17.62,0.28],[17.72,0.14],[17.48,-0.17]]);
    polygon(points=[[-10.61,4.58],[-10.91,4.07],[-10.7,2.92],[-10.41,2.39],[-11.75,1.06],[-12.59,0.02],[-12.93,-0.64],[-13.03,-0.75],[-13.17,-0.64],[-12.92,-0.13],[-13.24,0.23],[-14.08,-0.75],[-14.64,-0.45],[-15.58,-0.43],[-15.94,-0.43],[-16.23,-0.04],[-16.7,-0.49],[-16.84,-0.34],[-15.73,1.06],[-14.69,2.06],[-12.69,3.58],[-10.76,4.73]]);
    polygon(points=[[8.56,1.45],[8.41,1.34],[7.74,1.56],[4.28,2.97],[3.79,3.53],[2.5,3.97],[0.72,5.38],[0.29,6.26],[0.35,7.19],[1.03,8.03],[2.06,8.68],[2.01,8.98],[1.61,9.03],[0.85,8.63],[0.14,8.5],[-2.96,6.99],[-3.37,7.16],[-3.63,7.42],[-3.58,7.61],[-3.42,7.87],[-0.28,8.82],[1.91,9.3],[3.05,9.39],[3.21,9.21],[1.98,8.29],[1.35,7.51],[1.28,6.84],[1.61,6.22],[2.76,5.38],[3.89,4.89],[4.05,4.73],[4.12,4.18],[4.7,3.81],[5.2,3.86],[5.48,4.32],[6.67,3.95],[7.01,3.49],[7.52,3.69],[8.14,3.47]]);
}

module airsofthq_layer_airsoft() {
    polygon(points=[[-10.31,-1.08],[-10.31,-5.1],[-11.76,-5.16],[-11.8,-1.08]]);
    polygon(points=[[19.45,-1.43],[18.77,-2.11],[17.01,-2.13],[16.99,-5.1],[15.64,-5.16],[15.53,-5.06],[15.52,-2.13],[14.03,-2.11],[14.03,-1.08],[19.67,-1.07],[19.72,-1.17]]);
    polygon(points=[[13.48,-2.84],[12.85,-3.68],[10.62,-3.7],[10.55,-5.15],[9.1,-5.15],[9.1,-1.08],[13.53,-1.08],[13.53,-2.11],[10.66,-2.12],[10.56,-2.23],[10.56,-2.65],[10.66,-2.75],[13.44,-2.75]]);
    polygon(points=[[-12.4,-4.44],[-11.98,-5.07],[-12.03,-5.15],[-13.33,-5.16],[-13.59,-4.99],[-14.02,-4.37],[-17.04,-4.36],[-16.31,-3.39],[-14.65,-3.37],[-15.28,-2.29],[-15.44,-2.13],[-15.64,-2.12],[-18.11,-5.15],[-19.62,-5.16],[-19.66,-5.07],[-16.73,-1.4],[-16.41,-1.08],[-16.22,-1.02],[-14.8,-1.02],[-14.55,-1.14]]);
    polygon(points=[[2.27,-1.12],[1.43,-2.11],[-1.76,-2.12],[-1.86,-2.33],[-1.76,-2.7],[1.49,-2.7],[1.9,-2.87],[2.11,-3.08],[2.28,-3.54],[2.27,-4.36],[2.11,-4.73],[1.9,-4.94],[1.39,-5.16],[-2.64,-5.1],[-3.21,-4.57],[-3.53,-4.12],[0.81,-4.11],[0.92,-3.8],[0.81,-3.64],[-2.38,-3.64],[-2.84,-3.47],[-3.11,-3.21],[-3.27,-2.7],[-3.21,-1.77],[-2.84,-1.24],[-2.49,-1.07]]);
    polygon(points=[[-3.85,-5.11],[-5.67,-5.15],[-7.67,-3.47],[-7.61,-2.81],[-5.28,-2.79],[-5.21,-2.49],[-5.33,-2.08],[-8.09,-2.07],[-8.16,-5.1],[-9.6,-5.15],[-9.66,-2.03],[-9.56,-1.07],[-4.48,-1.07],[-4.12,-1.24],[-3.8,-1.81],[-3.86,-3.26],[-3.97,-3.47],[-4.39,-3.79],[-5.31,-3.89]]);
    polygon(points=[[8.45,-1.56],[8.57,-1.91],[8.57,-4.27],[8.45,-4.63],[8.19,-4.94],[7.62,-5.16],[3.59,-5.16],[3.08,-4.94],[2.87,-4.68],[2.7,-4.22],[2.7,-1.96],[2.87,-1.5],[3.18,-1.19],[3.48,-1.07],[7.83,-1.07],[8.19,-1.24],[4.18,-2.18],[4.23,-4.05],[7.1,-4.01],[7.04,-2.13]], paths=[[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],[16,17,18,19]]);
}

module airsofthq_layer_hq() {
    polygon(points=[[-0.76,-6.47],[-0.77,-8.87],[-1.85,-8.87],[-1.96,-7.62],[-4.1,-7.63],[-4.18,-8.87],[-5.31,-8.87],[-5.31,-5.64],[-4.23,-5.64],[-4.17,-6.63],[-4.06,-6.78],[-1.92,-6.77],[-1.81,-5.63],[-0.77,-5.64]]);
    polygon(points=[[4.84,-9.52],[5.1,-9.92],[4.85,-9.98],[3.97,-9.92],[1.82,-7.56],[1.82,-7.42],[1.96,-7.36],[2.7,-7.36],[3,-7.48],[3.42,-7.93],[3.54,-7.73],[3.47,-6.48],[2.7,-6.42],[1.02,-6.52],[1.03,-8.03],[1.9,-8.05],[2.54,-8.88],[0.45,-8.88],[0.25,-8.82],[-0.02,-8.56],[-0.13,-8.15],[-0.13,-6.31],[-0.02,-5.96],[0.19,-5.75],[0.71,-5.58],[3.75,-5.58],[4.21,-5.64],[4.47,-5.8],[4.69,-6.31],[4.69,-7.99],[4.57,-8.29],[4.11,-8.67]]);
}

module tars_wordmark_2d() {
    polygon(points=[[-18.55,9],[-10.55,9],[-11.35,7],[-13.65,7],[-13.65,0],[-15.65,0],[-15.65,7],[-18.55,7]]);
    polygon(points=[[-9.55,0],[-5.95,9],[-4.15,9],[-0.55,0],[-2.75,0],[-3.45,1.9],[-5.95,1.9],[-5.45,3.7],[-4.05,3.7],[-5.05,6.4],[-7.35,0]]);
    polygon(points=[[1.05,0],[1.05,5.4],[3.05,5.4],[3.05,0]]);
    polygon(points=[[1.05,9],[7.75,9],[9.15,7.6],[9.15,4.9],[7.85,3.6],[6.85,3.6],[9.25,0],[6.95,0],[4.65,3.6],[3.85,3.6],[3.85,5.4],[6.85,5.4],[7.15,5.7],[7.15,6.8],[6.85,7.1],[1.05,7.1]]);
    polygon(points=[[11.95,9],[18.45,9],[18.45,7.1],[12.95,7.1],[12.75,6.9],[12.75,5.6],[12.95,5.4],[17.35,5.4],[18.55,4.2],[18.55,1.2],[17.35,0],[10.75,0],[10.75,1.9],[16.35,1.9],[16.55,2.1],[16.55,3.3],[16.35,3.5],[11.95,3.5],[10.75,4.7],[10.75,7.8]]);
}

// ============================================================================
// FANTASMA DEL TRAMO TRASERO DEL CHASIS (SOLO PARA view_mode == "chassis_fit")
// ============================================================================
module ghost_chassis_rear_section() {
    difference() {
        union() {
            translate([-wall, y_rear - 22.0, -floor_t])
                cube([inner_w + 2*wall, 22.0, inner_h + floor_t + lid_t]);

            for (side = [-1, 1]) {
                px     = (side < 0) ? -2.5 : inner_w + 2.5;
                x_out  = (side < 0) ? (px - 3.3) : (px + 3.3);
                x_wall = (side < 0) ? -wall : (inner_w + wall);
                x_in   = (side < 0) ? (-wall + 1.0) : (inner_w + wall - 1.0);
                x0_out = min(x_out, x_in);  w_out  = abs(x_out - x_in);
                x0_w   = min(x_wall, x_in); w_wall = abs(x_wall - x_in);
                y0 = 79.7; ly = y_rear - y0;

                hull() {
                    translate([x0_out, y0, inner_h - 10.5]) cube([w_out, ly, 10.5 + lid_t]);
                    translate([x0_w,   y0, inner_h - 13.8]) cube([w_wall, ly, 13.8 + lid_t]);
                }
                hull() {
                    translate([x0_out, y0, -floor_t]) cube([w_out, ly, floor_t + 3.5]);
                    translate([x0_w,   y0, -floor_t]) cube([w_wall, ly, floor_t + 6.8]);
                }
            }
        }
        translate([0, y_rear - 23.0, 0])
            cube([inner_w, 23.0 - wall, inner_h]);
        translate([hel_x + hel_w/2 - 6.0, inner_l - 0.5, hel_z - 0.5])
            cube([12.0, wall + 1.5, 6.8]);
        translate([cx, y_rear + 0.5, 0])
            rotate([90, 0, 0])
                linear_extrude(height = 23.0)
                    polygon([[-8.5, -floor_t-0.2], [8.5, -floor_t-0.2], [8.5, -floor_t+1.3], [11.5, -2.2], [-11.5, -2.2], [-8.5, -floor_t+1.3]]);
    }
}
