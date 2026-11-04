/// Fechas y horas legibles en hora de Lima (UTC-5, sin horario de verano).
library;

const _meses = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'set',
  'oct',
  'nov',
  'dic',
];
const _mesesLargos = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const _dias = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
];

final _conZona = RegExp(r'(Z|[+-]\d\d:?\d\d)$');

DateTime ahoraLima() =>
    DateTime.now().toUtc().subtract(const Duration(hours: 5));

/// La API guarda los instantes en UTC sin zona (`2026-11-03T05:26:22`).
DateTime? aLima(String? iso) {
  if (iso == null || iso.isEmpty) return null;
  final t = DateTime.tryParse(_conZona.hasMatch(iso) ? iso : '${iso}Z');
  return t?.toUtc().subtract(const Duration(hours: 5));
}

/// `2026-11-03` → «Hoy», «Ayer» o «3 nov» (con el año si no es el actual).
String fechaAmigable(String fecha) {
  final f = DateTime.tryParse(fecha);
  if (f == null) return fecha;
  final hoy = ahoraLima();
  final dHoy = DateTime(hoy.year, hoy.month, hoy.day);
  final dias = dHoy.difference(DateTime(f.year, f.month, f.day)).inDays;
  if (dias == 0) return 'Hoy';
  if (dias == 1) return 'Ayer';
  final base = '${f.day} ${_meses[f.month - 1]}';
  return f.year == hoy.year ? base : '$base ${f.year}';
}

/// 12:26 a. m.
String horaCorta(DateTime t) {
  final h = t.hour % 12 == 0 ? 12 : t.hour % 12;
  final m = t.minute.toString().padLeft(2, '0');
  return '$h:$m ${t.hour < 12 ? 'a. m.' : 'p. m.'}';
}

/// martes 3 de noviembre
String fechaLarga(DateTime t) =>
    '${_dias[t.weekday - 1]} ${t.day} de ${_mesesLargos[t.month - 1]}';

String saludo(DateTime t) {
  if (t.hour >= 5 && t.hour < 12) return 'Buenos días';
  if (t.hour >= 12 && t.hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
