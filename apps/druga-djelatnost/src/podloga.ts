import {
  drugaDjelatnost2027,
  KOMORSKI_DOPRINOS_U_SNAZI,
  placa2027,
  plavaKarta2027,
  pretpostavke2027,
  ruleset2027,
} from '@hr-tax/data'
import type { PodlogaDrugeDjelatnosti } from '@hr-tax/engine'

/**
 * Два шари даних, на яких стоїть застосунок: закон і статистика (ADR-0001).
 *
 * Вужча за підкладку порівняння: тут немає ані `obrt na dobit`, ані правил
 * `član uprave`, ані неповного року — цей застосунок про один режим поряд із
 * наймом, і правила, яких він не питає, не мають лежати в нього в кишені.
 */
export const PODLOGA: PodlogaDrugeDjelatnosti = {
  ruleset: ruleset2027,
  pretpostavke: pretpostavke2027,
  placa: placa2027,
  drugaDjelatnost: drugaDjelatnost2027,
  plavaKarta: plavaKarta2027,
  komorskiDoprinos: KOMORSKI_DOPRINOS_U_SNAZI,
}
