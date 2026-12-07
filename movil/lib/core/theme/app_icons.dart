import 'package:flutter/widgets.dart';

/// Íconos de la app (Phosphor): trazos redondeados y rellenos, más claros y
/// amigables que los de Material por defecto. Un solo lugar para cambiarlos.
class AppIcons {
  AppIcons._();

  // Se usan las fuentes del paquete phosphor_flutter directamente: su código
  // Dart no compila con este Flutter (IconData ahora es una clase final).
  static const _p = 'phosphor_flutter';
  static const _b = 'PhosphorBold';
  static const _f = 'PhosphorFill';

  // Navegación
  static const IconData inicio = IconData(0xe2c2, fontFamily: _b, fontPackage: _p); // house
  static const IconData inicioActivo = IconData(0xe2c2, fontFamily: _f, fontPackage: _p); // house
  static const IconData nuevo = IconData(0xe3d6, fontFamily: _b, fontPackage: _p); // plusCircle
  static const IconData nuevoActivo = IconData(0xe3d6, fontFamily: _f, fontPackage: _p); // plusCircle
  static const IconData historial = IconData(0xe1a0, fontFamily: _b, fontPackage: _p); // clockCounterClockwise
  static const IconData historialActivo = IconData(0xe1a0, fontFamily: _f, fontPackage: _p); // clockCounterClockwise
  static const IconData perfil = IconData(0xe4c4, fontFamily: _b, fontPackage: _p); // userCircle
  static const IconData perfilActivo = IconData(0xe4c4, fontFamily: _f, fontPackage: _p); // userCircle
  static const IconData atras = IconData(0xe058, fontFamily: _b, fontPackage: _p); // arrowLeft
  static const IconData siguiente = IconData(0xe13a, fontFamily: _b, fontPackage: _p); // caretRight
  static const IconData arriba = IconData(0xe13c, fontFamily: _b, fontPackage: _p); // caretUp
  static const IconData abajo = IconData(0xe136, fontFamily: _b, fontPackage: _p); // caretDown

  // Viajes
  static const IconData camion = IconData(0xe4b4, fontFamily: _f, fontPackage: _p); // truck
  static const IconData navegar = IconData(0xeade, fontFamily: _f, fontPackage: _p); // navigationArrow
  static const IconData origen = IconData(0xe566, fontFamily: _f, fontPackage: _p); // dropHalf
  static const IconData agua = IconData(0xe210, fontFamily: _f, fontPackage: _p); // drop
  static const IconData destino = IconData(0xe316, fontFamily: _f, fontPackage: _p); // mapPin
  static const IconData destinoLinea = IconData(0xe316, fontFamily: _b, fontPackage: _p); // mapPin
  static const IconData llegada = IconData(0xea38, fontFamily: _f, fontPackage: _p); // flagCheckered
  static const IconData iniciar = IconData(0xe3d0, fontFamily: _f, fontPackage: _p); // play
  static const IconData hora = IconData(0xe19a, fontFamily: _f, fontPackage: _p); // clock
  static const IconData numero = IconData(0xe2a2, fontFamily: _b, fontPackage: _p); // hash
  static const IconData editar = IconData(0xe3b4, fontFamily: _f, fontPackage: _p); // pencilSimple
  static const IconData hoy = IconData(0xe712, fontFamily: _f, fontPackage: _p); // calendarCheck
  static const IconData calendario = IconData(0xe10a, fontFamily: _f, fontPackage: _p); // calendarBlank
  static const IconData calendarioEditar = IconData(0xe714, fontFamily: _b, fontPackage: _p); // calendarPlus
  static const IconData incidencia = IconData(0xe4e2, fontFamily: _f, fontPackage: _p); // warningCircle

  // Fotos
  static const IconData camara = IconData(0xe10e, fontFamily: _f, fontPackage: _p); // camera
  static const IconData sinFoto = IconData(0xe110, fontFamily: _b, fontPackage: _p); // cameraSlash

  // Estados
  static const IconData ok = IconData(0xe184, fontFamily: _f, fontPackage: _p); // checkCircle
  static const IconData cancelar = IconData(0xe4f8, fontFamily: _b, fontPackage: _p); // xCircle
  static const IconData mantenimiento = IconData(0xe5d4, fontFamily: _f, fontPackage: _p); // wrench
  static const IconData info = IconData(0xe2ce, fontFamily: _f, fontPackage: _p); // info
  static const IconData vacio = IconData(0xe4aa, fontFamily: _f, fontPackage: _p); // tray
  static const IconData sinConexion = IconData(0xe1b6, fontFamily: _f, fontPackage: _p); // cloudSlash
  static const IconData sincronizar = IconData(0xe094, fontFamily: _b, fontPackage: _p); // arrowsClockwise
  static const IconData recargar = IconData(0xe036, fontFamily: _b, fontPackage: _p); // arrowClockwise

  // Personas y cuenta
  static const IconData chofer = IconData(0xe9ac, fontFamily: _f, fontPackage: _p); // steeringWheel
  static const IconData ayudante = IconData(0xe68e, fontFamily: _f, fontPackage: _p); // usersThree
  static const IconData persona = IconData(0xe4c2, fontFamily: _f, fontPackage: _p); // user
  static const IconData candado = IconData(0xe308, fontFamily: _f, fontPackage: _p); // lockSimple
  static const IconData salir = IconData(0xe42a, fontFamily: _b, fontPackage: _p); // signOut
  static const IconData avisos = IconData(0xe0ce, fontFamily: _f, fontPackage: _p); // bell
  static const IconData modoClaro = IconData(0xe472, fontFamily: _f, fontPackage: _p); // sun
  static const IconData modoOscuro = IconData(0xe330, fontFamily: _f, fontPackage: _p); // moon

  // Mensajes
  static const IconData whatsapp = IconData(0xe5d0, fontFamily: _f, fontPackage: _p); // whatsappLogo
  static const IconData chat = IconData(0xe16c, fontFamily: _b, fontPackage: _p); // chatCircleDots
  static const IconData enviar = IconData(0xe396, fontFamily: _f, fontPackage: _p); // paperPlaneRight
  static const IconData buscar = IconData(0xe30c, fontFamily: _b, fontPackage: _p); // magnifyingGlass
}
