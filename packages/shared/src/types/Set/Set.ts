import { HCObject } from '../Object';
import { SetType } from './values';
/**
 * The list of all set codes
 */
export const allSetsList = [
  'HLC',
  'HLC_0',
  'HCV_1_0',
  'HLC_1',
  'HCV_1_1',
  'HLC_2',
  'HCV_1',
  'HC2',
  'HC2_0',
  'HCV_2_0',
  'HC2_1',
  'HCV_2_1',
  'HCV_2',
  'HC3',
  'HC3_0',
  'HCV_3_0',
  'HC3_1',
  'HCV_3_1',
  'HCV_3',
  'HBB_0',
  'HC4',
  'HC4_0',
  'HCV_4_0',
  'HC4_1',
  'HCV_4_1',
  'HBB_4',
  'HCV_4',
  'HC5',
  'HC6',
  'HC6_0',
  'HC6_1',
  'HCC',
  'HCV_6',
  'HWN',
  'HCP',
  'HCV_P',
  'HC7',
  'HC7_0',
  'HC7_1',
  'HBB_7',
  'HCV_7',
  'CDC',
  'HCK',
  'HCV_K',
  'HC8',
  'HC8_0',
  'HCJ',
  'HCV_J',
  'HC8_1',
  'HCV_8',
  'HKL',
  'HBB_HKL',
  'HCV_HKL',
  'HC9',
  'HC9_0',
  'HBB_9',
  'HCV_9',
  'SCL',
  'SCL_01',
  'SCL_02',
  'SCL_03',
  'HCV_SCL',
  'HDH',
  'HCV_HDH',
  'HDH_1',
  'HDH_2',
  'SCL_04',
  'HBB_SCL',
  'SCL_05',
  'SOH',
  'HCV_SOH',
  'SCL_06',
  'SCL_07',
  'SCL_08',
  'HC9_1',
  'SCL_09',
  'SCL_10',
  'SCL_11',
  'SCL_12',
  'SCL_13',
  'SCL_14',
  'SCL_15',
  'SCL_16',
  'SCL_17',
  'SCL_18',
  'SCL_19',
  'SCL_20',
  'SCL_21',
  'SCL_22',
  'SCL_23',
  'SCL_24',
  'SCL_25',
  'SCL_26',
  'SCL_27',
  'SCL_28',
  'SCL_29',
  'SCL_30',
  'PL1',
  'HCV_PL1',
  'BAR',
  'HCV_BAR',
  'HCV',
  'HCT',
  'HBB',
  'FHCJ',
  'SFT',
  'NRM',
] as const;

export const setPageOrder = [
  'NRM',
  'SFT',
  'HBB',
  'HCT',
  'HCV',
  'HCV_1',
  'HLC_2',
  'HCV_1_1',
  'HLC_1',
  'HCV_1_0',
  'HLC_0',
  'HLC',
  'HCV_2',
  'HCV_2_1',
  'HC2_1',
  'HCV_2_0',
  'HC2_0',
  'HC2',
  'HBB_0',
  'HCV_3',
  'HCV_3_1',
  'HC3_1',
  'HCV_3_0',
  'HC3_0',
  'HC3',
  'HCV_4',
  'HBB_4',
  'HCV_4_1',
  'HC4_1',
  'HCV_4_0',
  'HC4_0',
  'HC4',
  'HC5',
  'HWN',
  'HCV_6',
  'HCC',
  'HC6_1',
  'HC6_0',
  'HC6',
  'HCV_P',
  'HCP',
  'CDC',
  'HCV_7',
  'HBB_7',
  'HC7_1',
  'HC7_0',
  'HC7',
  'HCV_K',
  'HCK',
  'HCV_J',
  'FHCJ',
  'HCJ',
  'HCV_8',
  'HC8_1',
  'HC8_0',
  'HC8',
  'HCV_HKL',
  'HBB_HKL',
  'HKL',
  'HCV_SCL',
  'HBB_SCL',
  'SCL_30',
  'SCL_29',
  'SCL_28',
  'SCL_27',
  'SCL_26',
  'SCL_25',
  'SCL_24',
  'SCL_23',
  'SCL_22',
  'SCL_21',
  'SCL_20',
  'SCL_19',
  'SCL_18',
  'SCL_17',
  'SCL_16',
  'SCL_15',
  'SCL_14',
  'SCL_13',
  'SCL_12',
  'SCL_11',
  'SCL_10',
  'SCL_09',
  'SCL_08',
  'SCL_07',
  'SCL_06',
  'SCL_05',
  'SCL_04',
  'SCL_03',
  'SCL_02',
  'SCL_01',
  'SCL',
  'HDH_2',
  'HDH_1',
  'HCV_HDH',
  'HDH',
  'HCV_SOH',
  'SOH',
  'HCV_9',
  'HBB_9',
  'HC9_1',
  'HC9_0',
  'HC9',
  'HCV_PL1',
  'PL1',
  'HCV_BAR',
  'BAR',
  'All',
];

/**
 * The 3-6 character code for a set
 */
export type SetCode = (typeof allSetsList)[number];

type ReplaceUnderscoreWithDot<T extends string> = T extends `${infer Before}_${infer After}`
  ? `${Before}.${ReplaceUnderscoreWithDot<After>}`
  : T;

export type displaySetCode = ReplaceUnderscoreWithDot<SetCode>;

/**
 * A stored link.
 */
export type storedLink = {
  /**
   * The linked url.
   */
  url: string;
  /**
   * The text to use for the link.
   */
  text: string;
};

/**
 * Description of a Hellscube card set.
 *
 * @see {@link https://scryfall.com/docs/api/sets}
 */
export type HCSet = HCObject.Object<HCObject.ObjectType.Set> & {
  /**
   * A unique ID for this set on hellfall that will not change.
   *
   * @type UUID
   */
  id: string;
  /**
   * The unique three to five-letter code for this set.
   */
  code: SetCode;
  /**
   * The English name of the set.
   */
  name: string;
  /**
   * The English description of the set.
   */
  description: string;
  /**
   * A link to something to help.
   */
  quick_links?: storedLink[];
  /**
   * A link to a tts plugin, if not using the normal download.
   */
  tts_link?: storedLink;
  /**
   * A link to a pdf for self-printing.
   */
  print_link?: storedLink;
  /**
   * A computer-readable classification for this set. See {@link SetType}.
   */
  set_type: SetType;
  /**
   * The date the set was released.
   *
   * This is generally roughly the date that the corresponding submissions channel was closed
   * for this set. However, for SCL, this is instead the date that the winners were announced.
   *
   * @type IsoDate
   */
  released_at?: string;
  /**
   * The block code for this set, if any.
   */
  // block_code?: string;
  /**
   * The block or group name code for this set, if any.
   */
  // block?: string;
  /**
   * The set code for the parent set, if any. This set will be used for its image if it exists.
   */
  parent_set_code?: SetCode;
  /**
   * The set codes for the daughter sets, if any. These sets will also be fetched
   * when searching for/downloading from this set.
   */
  child_set_codes?: SetCode[];
  /**
   * The number of cards in this set.
   */
  card_count?: number;
  /**
   * Whether to order collector numbers by color (if not, defaults to using AO)
   */
  use_color_order?: boolean;
  /**
   * A URI to an SVG file for this set's icon.
   *
   * @type URI
   */
  filename?: string;
  /**
   * Whether the set is ready for MPC autofill
   */
  ready_for_autofill?: boolean;
  /**
   * Whether to include lands in the MPC autofill
   */
  include_lands?: boolean;
  /**
   * This tracks if a set has been completed, and this can be requested in discord.
   */
  mpc_link_text?: string;
  /**
   * Custom JSON serialization to ensure consistent property order.
   * This method is automatically called by JSON.stringify().
   *
   * @returns An ordered object representation of the card
   */
  toJSON?(): Record<string, any>;
};

// ,
//       "child_set_codes": ["HBB.J"]
//     },
//     {
//       "id": "",
//       "code": "HBB.J",
//       "name": "Jumpstart Lands",
//       "description": "The basic lands from Hellscube Jumpstart.",
//       "set_type": "land",
//       "parent_set_code": "HCJ"
