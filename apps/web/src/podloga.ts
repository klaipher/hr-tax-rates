import {
  clanUprave2027,
  drugaDjelatnost2027,
  obrtNaDobit2027,
  obrtNaDohodak2027,
  PRAVILA_NEPUNE_GODINE,
  placa2027,
  plavaKarta2027,
  pretpostavke2027,
  ruleset2027,
} from '@hr-tax/data'
import type { PodlogaUsporedbe } from '@hr-tax/engine'

/**
 * Два шари даних, на яких стоїть застосунок: закон і статистика (ADR-0001).
 *
 * Живе окремим модулем, бо потрібне не лише формі: пояснення недоступності
 * режиму бере з `ruleset` поріг паушалу, і зашивати це юридичне число в
 * переклад було б порушенням ADR-0002.
 */
export const PODLOGA: PodlogaUsporedbe = {
  ruleset: ruleset2027,
  pretpostavke: pretpostavke2027,
  obrtNaDohodak: obrtNaDohodak2027,
  obrtNaDobit: obrtNaDobit2027,
  drugaDjelatnost: drugaDjelatnost2027,
  nepunaGodina: PRAVILA_NEPUNE_GODINE,
  placa: placa2027,
  clanUprave: clanUprave2027,
  plavaKarta: plavaKarta2027,
}
