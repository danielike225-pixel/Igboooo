export type TicketTemplateId = 'a4-eticket' | 'landscape-pass' | 'vertical-stub';

export type PaperFormat = 'a4' | 'letter';

export type TicketThemeId = 'obsidian' | 'cobalt' | 'emerald' | 'burgundy' | 'custom';

export type TicketLogoMode = 'none' | 'uploaded';

export type TimeFormatMode = '24h' | '12h';

export interface CustomTicketField {
  id: string;
  label: string;
  value: string;
}

export interface TicketData {
  template: TicketTemplateId;
  paperFormat: PaperFormat;
  theme: TicketThemeId;
  customAccent: string;
  logoMode: TicketLogoMode;
  logoDataUrl: string | null;
  logoAltText: string;
  issuerName: string;
  issuerTagline: string;
  ticketType: string;
  eventTitle: string;
  eventSubtitle: string;
  eventDate: string;
  doorsTime: string;
  startTime: string;
  endTime: string;
  timeFormat: TimeFormatMode;
  venueName: string;
  venueAddress: string;
  section: string;
  row: string;
  seat: string;
  gate: string;
  holderName: string;
  holderEmail: string;
  orderNumber: string;
  ticketCode: string;
  price: string;
  currency: string;
  quantityLabel: string;
  issuedAt: string;
  notes: string;
  showQrCode: boolean;
  showBarcode: boolean;
  showStubCutLine: boolean;
  customFields: CustomTicketField[];
}

export type ValidationErrors = Partial<Record<
  | 'issuerName'
  | 'eventTitle'
  | 'eventDate'
  | 'startTime'
  | 'venueName'
  | 'holderName'
  | 'ticketCode',
  string
>>;

export interface SavedTicketDraft {
  id: string;
  name: string;
  updatedAt: string;
  data: TicketData;
}
