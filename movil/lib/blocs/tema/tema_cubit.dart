import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hive/hive.dart';

/// Maneja el modo de tema (claro / oscuro) y lo guarda localmente.
class TemaCubit extends Cubit<ThemeMode> {
  static const _box = 'config';
  static const _key = 'oscuro';

  TemaCubit() : super(_inicial());

  static ThemeMode _inicial() {
    final oscuro = Hive.box(_box).get(_key, defaultValue: false) as bool;
    return oscuro ? ThemeMode.dark : ThemeMode.light;
  }

  bool get esOscuro => state == ThemeMode.dark;

  void alternar(bool oscuro) {
    Hive.box(_box).put(_key, oscuro);
    emit(oscuro ? ThemeMode.dark : ThemeMode.light);
  }
}
