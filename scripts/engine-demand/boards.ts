// Boards to read. "check" entries are addresses still to be confirmed: a wrong one answers 404 once and is skipped.
import * as fs from 'node:fs';
import { CANDIDATES } from '../market/boardCandidates';

export interface Board { name: string; ats: string; slug: string }
const wd = (name: string, slug: string): Board => ({ name, ats: 'workday', slug });
const sr = (name: string, slug: string): Board => ({ name, ats: 'smartrecruiters', slug });

const CORE: Board[] = [
  sr('Bosch', 'BoschGroup'), sr('AECOM', 'AECOM2'), sr('Eurofins', 'Eurofins'), sr('SGS', 'SGS'), sr('Continental', 'Continental'), sr('Expleo', 'ExpleoGroup'), sr('Wabtec', 'Wabtec'),
  sr('Renishaw', 'Renishaw'), sr('Endress+Hauser', 'EndressHauser'), sr('Alstom', 'Alstom'), sr('Alten', 'ALTEN'), sr('Bureau Veritas', 'BureauVeritas'), sr('Arup', 'Arup'), sr('Colliers', 'Colliers'),
  sr('Vestas', 'Vestas'), sr('Siemens Gamesa', 'SiemensGamesa'), sr('KONE', 'KONE'), sr('Sutherland', 'Sutherland'), sr('Western Digital', 'WesternDigital'), sr('Sandisk', 'Sandisk'), sr('Intertek', 'Intertek'),
  wd('Vanderlande', 'vanderlande/wd3/careers'), wd('Micron', 'micron/wd1/External'), wd('NXP', 'nxp/wd3/careers'), wd('Analog Devices', 'analogdevices/wd1/External'), wd('Cadence', 'cadence/wd1/External_Careers'),
  wd('Intel', 'intel/wd1/External'), wd('KLA', 'kla/wd1/Search'), wd('Samsung', 'sec/wd3/Samsung_Careers'), wd('Marvell', 'marvell/wd1/MarvellCareers'), wd('GlobalFoundries', 'globalfoundries/wd1/External'),
  wd('Microchip', 'microchiphr/wd5/External'), wd('onsemi', 'onsemi/wd1/onsemi_careers'), wd('Broadcom', 'broadcom/wd1/External_Career'), wd('GE Vernova', 'gevernova/wd5/Vernova_ExternalSite'), wd('GE Aerospace', 'geaerospace/wd5/GE_ExternalSite'),
  wd('GE HealthCare', 'gehc/wd5/GEHC_ExternalSite'), wd('Caterpillar', 'cat/wd5/CaterpillarCareers'), wd('Airbus', 'ag/wd3/Airbus'), wd('Boeing', 'boeing/wd1/EXTERNAL_CAREERS'), wd('RTX', 'globalhr/wd5/REC_RTX_Ext_Gateway'),
  wd('Shell', 'shell/wd3/ShellCareers'), wd('Baker Hughes', 'bakerhughes/wd5/BakerHughes'), wd('KBR', 'kbr/wd5/KBR_Careers'), wd('Johnson Controls', 'jci/wd5/JCI'), wd('Carrier', 'carrier/wd5/jobs'), wd('Otis', 'otis/wd5/REC_Ext_Gateway'),
  wd('Trane', 'tranetechnologies/wd5/TraneTechnologies'), wd('Aptiv', 'aptiv/wd5/APTIV_CAREERS'), wd('BorgWarner', 'borgwarner/wd5/BorgWarner_Careers'), wd('Magna', 'magna/wd3/Magna'), wd('Valeo', 'valeo/wd3/valeo_jobs'),
  wd('Philips', 'philips/wd3/jobs-and-careers'), wd('Medtronic', 'medtronic/wd1/MedtronicCareers'), wd('Stryker', 'stryker/wd1/StrykerCareers'), wd('Abbott', 'abbott/wd5/abbottcareers'), wd('Thermo Fisher', 'thermofisher/wd5/ThermoFisherCareers'),
  wd('Pfizer', 'pfizer/wd1/PfizerCareers'), wd('AstraZeneca', 'astrazeneca/wd3/Careers'), wd('Novartis', 'novartis/wd3/Novartis_Careers'), wd('Sanofi', 'sanofi/wd3/SanofiCareers'), wd('GSK', 'gsk/wd5/GSKCareers'), wd('Amgen', 'amgen/wd1/Careers'),
  wd('Dow', 'dow/wd1/ExternalCareers'), wd('Linde', 'linde/wd3/linde'), wd('Air Liquide', 'airliquidehr/wd3/AirLiquideExternalCareer'), wd('Hitachi', 'hitachi/wd1/hitachi'), wd('Hexagon', 'hexagon/wd3/Hexagon'), wd('Wood', 'woodplc/wd3/Careers'),
  wd('Mott MacDonald', 'mottmac/wd3/External'), wd('WSP', 'wsp/wd3/WSP_Careers'), wd('Ramboll', 'ramboll/wd3/Ramboll_Careers'), wd('CNH', 'cnhind/wd1/CNH_Industrial'), wd('Xylem', 'xylem/wd5/xylem-careers'), wd('Rockwell Automation', 'rockwellautomation/wd1/External_Rockwell_Automation'),
  wd('3M', '3m/wd1/Search'), wd('Corning', 'corning/wd5/External'), wd('Timken', 'timken/wd1/Timken'), wd('Flowserve', 'flowserve/wd1/Flowserve'), wd('Emerson', 'emerson/wd5/Emerson'), wd('Danfoss', 'danfoss/wd3/Danfoss'), wd('Cummins', 'cummins/wd5/Cummins'),
  { name: 'Goken', ats: 'greenhouse', slug: 'gokenamericallc' },
];

export function allBoards(): Board[] {
  const known = JSON.parse(fs.readFileSync('src/data/market/registry/flagshipRegistry.json', 'utf8')) as Array<{ id: string; name?: string; companyName?: string; ats: string; slug: string }>;
  const all: Board[] = [
    // Core engineering employers first, so they are read even if a group runs out of time.
    ...CORE,
    ...known.map((c) => ({ name: c.name ?? c.companyName ?? c.id, ats: c.ats, slug: c.slug })),
    ...CANDIDATES.map((c) => ({ name: c.name, ats: c.ats as string, slug: c.slug })),
  ];
  return [...new Map(all.map((b) => [`${b.ats}/${b.slug.toLowerCase()}`, b])).values()];
}
