export type Lang = 'ru' | 'ky' | 'en';
export type DistrictId = 'len' | 'per' | 'sve' | 'okt';
export type Status = 'LIVE' | 'DELAYED' | 'LIMITED' | 'OFFLINE';
/** Слои 3D-карты и её режимы: объём, вид сверху, датчики, частицы. */
export type Layer = 'borders' | 'buildings' | 'roads' | 'green' | 'sensors' | 'pm' | 'terrain' | 'haze' | 'notes';
export type MapView = '3d' | '2d' | 'sens' | 'dots';
export type RGB = [number, number, number];

export interface Sensor { id: number; name: string; lat: number; lon: number; d: DistrictId; pm: number; pm10: number | null; time: string }
export interface Live { fetched: string; source: string; districts: Partial<Record<DistrictId, { pm: number; n: number; min: number; max: number; time: string }>>; sensors: Sensor[] }
export interface History { ids: DistrictId[]; rows: [string, ...(number | null)[]][] }
/** Сутки по Бишкеку: [дата, среднее, минимум, максимум, часов с данными] для каждого района. */
export interface Daily { ids: DistrictId[]; rows: [string, ...([number, number, number, number] | null)[]][] }
/** Погода из сводок METAR аэропорта Манас: время, °C, точка росы, влажность %, ветер ° (null — переменный или штиль), м/с, видимость м, давление гПа, явления. */
export interface Weather { station: string; rows: [string, number, number, number, number | null, number, number | null, number, string][] }
export interface Period { ru: string; ky: string; en: string; type: 'week' | 'moment' | 'day'; x: Record<DistrictId, number>; url: string }
export interface Own { pm: number; time: string; source: string }
/** Показатель района. Все разделы сайта получают его из store.reading(). */
export interface Reading { pm: number; kind: Status; fresh: boolean; time: string | null; live?: { n: number; min: number; max: number }; hist?: boolean; period?: Period; source?: string }

export interface Geo { origin: [number, number]; kx: number; ky: number; districts: { id: DistrictId; area: number; label: [number, number]; ll: [number, number]; rings: [number, number][][] }[] }
export interface SceneData { districts: Geo; buildings: Record<DistrictId, number[]>; roads: Record<DistrictId, number[][]>; green: { green: number[][]; water: number[][]; rivers: number[][] }; terrain: { x0: number; x1: number; y0: number; y1: number; w: number; h: number; e: number[] } }
