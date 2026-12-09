export interface GazetteerEntry {
  name: string;
  district: string;
  lat: number;
  lng: number;
  isDhakaRegion?: boolean;
  aliases: string[];
}

export interface ParsedBangladeshTicket {
  cleanAddress: string;
  searchVariants: string[];
  fallbackAddress?: string;
  fullAddress: string;
  areaOrCity: string;
  removedDetailsSummary: string;
  detectedCustomerName: string;
  detectedCustomerPhone: string;
  isDhakaRegion: boolean;
  matchedDistrict?: GazetteerEntry;
  directCoordinates?: {
    lat: number;
    lng: number;
    formattedAddress: string;
    source: 'places' | 'geocode';
  };
}

export interface ServerGeoResult {
  lat: number;
  lng: number;
  formattedAddress: string;
  placeId: string;
  source: 'places' | 'geocode';
}

export const BANGLADESH_BOUNDS = {
  minLat: 20.3,
  maxLat: 26.75,
  minLng: 88.0,
  maxLng: 92.75,
};

export function isInsideBangladesh(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= BANGLADESH_BOUNDS.minLat &&
    lat <= BANGLADESH_BOUNDS.maxLat &&
    lng >= BANGLADESH_BOUNDS.minLng &&
    lng <= BANGLADESH_BOUNDS.maxLng
  );
}

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII_DIGITS[ch] ?? ch);
}

export function stripHouseAndFlatNumbers(input: string): string {
  let cleaned = input
    .replace(
      /\b(?:house|h\.?\s*no|holding|plot|bldg|building|flat|fl|apt|apartment|suite|unit|floor|level|room)\b[\s.:#-]*[a-zA-Z0-9/\-–]+(?:\s*(?:st|nd|rd|th))?/gi,
      ' '
    )
    .replace(/\b\d+(?:st|nd|rd|th)\s+floor\b/gi, ' ')
    .replace(/\bH\s*[-#:]\s*[a-zA-Z0-9/\-]+\b/gi, ' ')
    .replace(
      /(?:হাউজ|হাউস|বাসা|বাড়ি|বাড়ি|হোল্ডিং|প্লট|ফ্ল্যাট|ফ্লাট|এপার্টমেন্ট|অ্যাপার্টমেন্ট|ভবন|লিফটের|রুম)\s*(?:নং|নম্বর|নাম্বার)?\s*[:.#-]?\s*[\u09E6-\u09EF0-9a-zA-Z/\-–]+/gi,
      ' '
    )
    .replace(/[\u09E6-\u09EF0-9]+(?:য়|য়|র্থ|ষ্ঠ|ম|য়\s*তলা|তলা)\b/gi, ' ');

  cleaned = cleaned
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/^[,\s.-]+|[,\s.-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleaned;
}

// Comprehensive All-64 Bangladesh Districts + Major Cities, Upazilas & Metro Areas (English + Bengali)
export const BD_DISTRICTS: GazetteerEntry[] = [
  // Dhaka Division
  { name: 'Dhaka', district: 'Dhaka', lat: 23.8103, lng: 90.4125, isDhakaRegion: true, aliases: ['dhaka', 'ঢাকা', 'dacca', 'dhaka metro'] },
  { name: 'Gazipur', district: 'Gazipur', lat: 23.9999, lng: 90.4203, isDhakaRegion: true, aliases: ['gazipur', 'গাজীপুর', 'জয়দেবপুর', 'জয়দেবপুর', 'joydebpur'] },
  { name: 'Narayanganj', district: 'Narayanganj', lat: 23.6238, lng: 90.5, isDhakaRegion: true, aliases: ['narayanganj', 'narayangonj', 'নারায়ণগঞ্জ', 'নারায়ণগঞ্জ'] },
  { name: 'Narsingdi', district: 'Narsingdi', lat: 23.9229, lng: 90.7177, aliases: ['narsingdi', 'নরসিংদী'] },
  { name: 'Munshiganj', district: 'Munshiganj', lat: 23.5422, lng: 90.5305, aliases: ['munshiganj', 'munshigonj', 'মুন্সিগঞ্জ', 'মুন্সীগঞ্জ', 'bikrampur', 'বিক্রমপুর'] },
  { name: 'Manikganj', district: 'Manikganj', lat: 23.8644, lng: 90.0047, aliases: ['manikganj', 'manikgonj', 'মানিকগঞ্জ'] },
  { name: 'Tangail', district: 'Tangail', lat: 24.2513, lng: 89.9167, aliases: ['tangail', 'টাঙ্গাইল', 'টাংগাইল'] },
  { name: 'Kishoreganj', district: 'Kishoreganj', lat: 24.4449, lng: 90.7766, aliases: ['kishoreganj', 'kishoregonj', 'কিশোরগঞ্জ'] },
  { name: 'Faridpur', district: 'Faridpur', lat: 23.6071, lng: 89.8429, aliases: ['faridpur', 'ফরিদপুর'] },
  { name: 'Gopalganj', district: 'Gopalganj', lat: 23.0051, lng: 89.8266, aliases: ['gopalganj', 'gopalgonj', 'গোপালগঞ্জ'] },
  { name: 'Madaripur', district: 'Madaripur', lat: 23.1641, lng: 90.1897, aliases: ['madaripur', 'মাদারীপুর'] },
  { name: 'Rajbari', district: 'Rajbari', lat: 23.7574, lng: 89.6445, aliases: ['rajbari', 'রাজবাড়ী', 'রাজবাড়ী'] },
  { name: 'Shariatpur', district: 'Shariatpur', lat: 23.2423, lng: 90.4348, aliases: ['shariatpur', 'শরীয়তপুর', 'শরীয়তপুর'] },

  // Chattogram Division
  { name: 'Chattogram', district: 'Chattogram', lat: 22.3569, lng: 91.7832, aliases: ['chattogram', 'chittagong', 'ctg', 'চট্টগ্রাম', 'চিটাগং'] },
  { name: "Cox's Bazar", district: "Cox's Bazar", lat: 21.4272, lng: 92.0058, aliases: ["cox's bazar", 'coxs bazar', 'coxsbazar', 'cox bazar', 'কক্সবাজার'] },
  { name: 'Cumilla', district: 'Cumilla', lat: 23.4607, lng: 91.1809, aliases: ['cumilla', 'comilla', 'কুমিল্লা'] },
  { name: 'Chandpur', district: 'Chandpur', lat: 23.2333, lng: 90.6713, aliases: ['chandpur', 'চাঁদপুর'] },
  { name: 'Brahmanbaria', district: 'Brahmanbaria', lat: 23.9571, lng: 91.1119, aliases: ['brahmanbaria', 'b baria', 'b-baria', 'ব্রাহ্মণবাড়িয়া', 'ব্রাহ্মণবাড়িয়া'] },
  { name: 'Noakhali', district: 'Noakhali', lat: 22.8696, lng: 91.0994, aliases: ['noakhali', 'নোয়াখালী', 'নোয়াখালী', 'maijdee', 'মাইজদী'] },
  { name: 'Feni', district: 'Feni', lat: 23.0159, lng: 91.3976, aliases: ['feni', 'ফেনী'] },
  { name: 'Lakshmipur', district: 'Lakshmipur', lat: 22.9447, lng: 90.8282, aliases: ['lakshmipur', 'laxmipur', 'লক্ষ্মীপুর'] },
  { name: 'Rangamati', district: 'Rangamati', lat: 22.6533, lng: 92.1753, aliases: ['rangamati', 'রাঙ্গামাটি', 'রাঙামাটি'] },
  { name: 'Bandarban', district: 'Bandarban', lat: 22.1953, lng: 92.2184, aliases: ['bandarban', 'বান্দরবান'] },
  { name: 'Khagrachari', district: 'Khagrachari', lat: 23.1193, lng: 91.9847, aliases: ['khagrachari', 'khagrachhari', 'খাগড়াছড়ি', 'খাগড়াছড়ি'] },

  // Sylhet Division
  { name: 'Sylhet', district: 'Sylhet', lat: 24.8949, lng: 91.8687, aliases: ['sylhet', 'সিলেট'] },
  { name: 'Moulvibazar', district: 'Moulvibazar', lat: 24.4829, lng: 91.7774, aliases: ['moulvibazar', 'maulvibazar', 'মৌলভীবাজার', 'sreemangal', 'শ্রীমঙ্গল'] },
  { name: 'Habiganj', district: 'Habiganj', lat: 24.3749, lng: 91.4155, aliases: ['habiganj', 'habigonj', 'হবিগঞ্জ'] },
  { name: 'Sunamganj', district: 'Sunamganj', lat: 25.0658, lng: 91.395, aliases: ['sunamganj', 'sunamgonj', 'সুনামগঞ্জ'] },

  // Rajshahi Division
  { name: 'Rajshahi', district: 'Rajshahi', lat: 24.3745, lng: 88.6042, aliases: ['rajshahi', 'রাজশাহী'] },
  { name: 'Bogura', district: 'Bogura', lat: 24.8465, lng: 89.3773, aliases: ['bogura', 'bogra', 'বগুড়া', 'বগুড়া'] },
  { name: 'Pabna', district: 'Pabna', lat: 24.0063, lng: 89.2372, aliases: ['pabna', 'পাবনা', 'ishwardi', 'ঈশ্বরদী'] },
  { name: 'Sirajganj', district: 'Sirajganj', lat: 24.4534, lng: 89.7007, aliases: ['sirajganj', 'sirajgonj', 'সিরাজগঞ্জ'] },
  { name: 'Natore', district: 'Natore', lat: 24.4206, lng: 89.0003, aliases: ['natore', 'নাটোর'] },
  { name: 'Naogaon', district: 'Naogaon', lat: 24.7936, lng: 88.9318, aliases: ['naogaon', 'নওগাঁ'] },
  { name: 'Joypurhat', district: 'Joypurhat', lat: 25.0968, lng: 89.0227, aliases: ['joypurhat', 'জয়পুরহাট', 'জয়পুরহাট'] },
  { name: 'Chapainawabganj', district: 'Chapainawabganj', lat: 24.5965, lng: 88.2775, aliases: ['chapainawabganj', 'nawabganj', 'চাঁপাইনবাবগঞ্জ'] },

  // Khulna Division
  { name: 'Khulna', district: 'Khulna', lat: 22.8456, lng: 89.5403, aliases: ['khulna', 'খুলনা'] },
  { name: 'Jashore', district: 'Jashore', lat: 23.1664, lng: 89.2081, aliases: ['jashore', 'jessore', 'যশোর'] },
  { name: 'Satkhira', district: 'Satkhira', lat: 22.7185, lng: 89.0705, aliases: ['satkhira', 'সাতক্ষীরা'] },
  { name: 'Bagerhat', district: 'Bagerhat', lat: 22.6516, lng: 89.7859, aliases: ['bagerhat', 'বাগেরহাট'] },
  { name: 'Kushtia', district: 'Kushtia', lat: 23.9013, lng: 89.1205, aliases: ['kushtia', 'কুষ্টিয়া', 'কুষ্টিয়া'] },
  { name: 'Jhenaidah', district: 'Jhenaidah', lat: 23.5448, lng: 89.1539, aliases: ['jhenaidah', 'jhenidah', 'ঝিনাইদহ'] },
  { name: 'Chuadanga', district: 'Chuadanga', lat: 23.6402, lng: 88.8418, aliases: ['chuadanga', 'চুয়াডাঙ্গা', 'চুয়াডাঙ্গা'] },
  { name: 'Meherpur', district: 'Meherpur', lat: 23.7622, lng: 88.6318, aliases: ['meherpur', 'মেহেরপুর'] },
  { name: 'Magura', district: 'Magura', lat: 23.4873, lng: 89.4199, aliases: ['magura', 'মাগুরা'] },
  { name: 'Narail', district: 'Narail', lat: 23.1725, lng: 89.5127, aliases: ['narail', 'নড়াইল', 'নড়াইল'] },

  // Barishal Division
  { name: 'Barishal', district: 'Barishal', lat: 22.701, lng: 90.3535, aliases: ['barishal', 'barisal', 'বরিশাল'] },
  { name: 'Patuakhali', district: 'Patuakhali', lat: 22.3596, lng: 90.3299, aliases: ['patuakhali', 'পটুয়াখালী', 'পটুয়াখালী', 'kuakata', 'কুয়াকাটা'] },
  { name: 'Bhola', district: 'Bhola', lat: 22.6859, lng: 90.6482, aliases: ['bhola', 'ভোলা'] },
  { name: 'Pirojpur', district: 'Pirojpur', lat: 22.5841, lng: 89.972, aliases: ['pirojpur', 'পিরোজপুর'] },
  { name: 'Jhalokati', district: 'Jhalokati', lat: 22.6406, lng: 90.1987, aliases: ['jhalokati', 'jhalokathi', 'ঝালকাঠি'] },
  { name: 'Barguna', district: 'Barguna', lat: 22.1592, lng: 90.1256, aliases: ['barguna', 'বরগুনা'] },

  // Rangpur Division
  { name: 'Rangpur', district: 'Rangpur', lat: 25.7439, lng: 89.2752, aliases: ['rangpur', 'রংপুর'] },
  { name: 'Dinajpur', district: 'Dinajpur', lat: 25.6217, lng: 88.6355, aliases: ['dinajpur', 'দিনাজপুর'] },
  { name: 'Kurigram', district: 'Kurigram', lat: 25.8054, lng: 89.6362, aliases: ['kurigram', 'কুড়িগ্রাম', 'কুড়িগ্রাম'] },
  { name: 'Gaibandha', district: 'Gaibandha', lat: 25.3288, lng: 89.5281, aliases: ['gaibandha', 'গাইবান্ধা'] },
  { name: 'Nilphamari', district: 'Nilphamari', lat: 25.9318, lng: 88.856, aliases: ['nilphamari', 'নীলফামারী', 'saidpur', 'সৈয়দপুর', 'সৈয়দপুর'] },
  { name: 'Lalmonirhat', district: 'Lalmonirhat', lat: 25.9923, lng: 89.2847, aliases: ['lalmonirhat', 'লালমনিরহাট'] },
  { name: 'Thakurgaon', district: 'Thakurgaon', lat: 26.0337, lng: 88.4617, aliases: ['thakurgaon', 'ঠাকুরগাঁও'] },
  { name: 'Panchagarh', district: 'Panchagarh', lat: 26.3411, lng: 88.5542, aliases: ['panchagarh', 'পঞ্চগড়', 'পঞ্চগড়'] },

  // Mymensingh Division
  { name: 'Mymensingh', district: 'Mymensingh', lat: 24.7471, lng: 90.4203, aliases: ['mymensingh', 'ময়মনসিংহ', 'ময়মনসিংহ'] },
  { name: 'Jamalpur', district: 'Jamalpur', lat: 24.9375, lng: 89.9378, aliases: ['jamalpur', 'জামালপুর'] },
  { name: 'Netrokona', district: 'Netrokona', lat: 24.8709, lng: 90.7279, aliases: ['netrokona', 'netrakona', 'নেত্রকোনা', 'নেত্রকোণা'] },
  { name: 'Sherpur', district: 'Sherpur', lat: 25.0205, lng: 90.0153, aliases: ['sherpur', 'শেরপুর'] },
];

// High-frequency urban neighborhoods, sectors, thanas, & industrial corridors across Bangladesh
export const BD_LOCAL_HUBS: GazetteerEntry[] = [
  // Dhaka North / Uttara / Gazipur / Savar Corridor
  { name: 'Uttara', district: 'Dhaka', lat: 23.8759, lng: 90.3795, isDhakaRegion: true, aliases: ['uttara', 'উত্তরা'] },
  { name: 'Dewancity, Uttara', district: 'Dhaka', lat: 23.8825, lng: 90.3652, isDhakaRegion: true, aliases: ['dewancity', 'dewan city', 'দেওয়ান সিটি', 'দেওয়ান সিটি'] },
  { name: 'Sector 1, Uttara', district: 'Dhaka', lat: 23.8617, lng: 90.4002, isDhakaRegion: true, aliases: ['sector 1', 'sector-1', 'সেক্টর ১', 'সেক্টর-১'] },
  { name: 'Sector 3, Uttara', district: 'Dhaka', lat: 23.8648, lng: 90.3947, isDhakaRegion: true, aliases: ['sector 3', 'sector-3', 'সেক্টর ৩', 'সেক্টর-৩'] },
  { name: 'Sector 4, Uttara', district: 'Dhaka', lat: 23.8669, lng: 90.4021, isDhakaRegion: true, aliases: ['sector 4', 'sector-4', 'সেক্টর ৪', 'সেক্টর-৪'] },
  { name: 'Sector 5, Uttara', district: 'Dhaka', lat: 23.8686, lng: 90.3911, isDhakaRegion: true, aliases: ['sector 5', 'sector-5', 'সেক্টর ৫', 'সেক্টর-৫'] },
  { name: 'Sector 6, Uttara', district: 'Dhaka', lat: 23.8732, lng: 90.4034, isDhakaRegion: true, aliases: ['sector 6', 'sector-6', 'সেক্টর ৬', 'সেক্টর-৬'] },
  { name: 'Sector 7, Uttara', district: 'Dhaka', lat: 23.8712, lng: 90.3944, isDhakaRegion: true, aliases: ['sector 7', 'sector-7', 'সেক্টর ৭', 'সেক্টর-৭'] },
  { name: 'Sector 9, Uttara', district: 'Dhaka', lat: 23.8768, lng: 90.3961, isDhakaRegion: true, aliases: ['sector 9', 'sector-9', 'সেক্টর ৯', 'সেক্টর-৯'] },
  { name: 'Sector 10, Uttara', district: 'Dhaka', lat: 23.8842, lng: 90.3887, isDhakaRegion: true, aliases: ['sector 10', 'sector-10', 'সেক্টর ১০', 'সেক্টর-১০'] },
  { name: 'Sector 11, Uttara', district: 'Dhaka', lat: 23.8774, lng: 90.3863, isDhakaRegion: true, aliases: ['sector 11', 'sector-11', 'সেক্টর ১১', 'সেক্টর-১১'] },
  { name: 'Sector 12, Uttara', district: 'Dhaka', lat: 23.8726, lng: 90.3765, isDhakaRegion: true, aliases: ['sector 12', 'sector-12', 'সেক্টর ১২', 'সেক্টর-১২'] },
  { name: 'Sector 13, Uttara', district: 'Dhaka', lat: 23.8698, lng: 90.3827, isDhakaRegion: true, aliases: ['sector 13', 'sector-13', 'সেক্টর ১৩', 'সেক্টর-১৩'] },
  { name: 'Sector 14, Uttara', district: 'Dhaka', lat: 23.8655, lng: 90.3852, isDhakaRegion: true, aliases: ['sector 14', 'sector-14', 'সেক্টর ১৪', 'সেক্টর-১৪'] },
  { name: 'Sector 15, Uttara', district: 'Dhaka', lat: 23.8669, lng: 90.3622, isDhakaRegion: true, aliases: ['sector 15', 'sector-15', 'সেক্টর ১৫', 'সেক্টর-১৫'] },
  { name: 'Diabari, Uttara', district: 'Dhaka', lat: 23.8691, lng: 90.3658, isDhakaRegion: true, aliases: ['diabari', 'দিয়াবাড়ি', 'দিয়াবাড়ি'] },
  { name: 'Dakshinkhan', district: 'Dhaka', lat: 23.8576, lng: 90.4222, isDhakaRegion: true, aliases: ['dakshinkhan', 'dakkhinkhan', 'দক্ষিণখান'] },
  { name: 'Uttarkhan', district: 'Dhaka', lat: 23.8742, lng: 90.4357, isDhakaRegion: true, aliases: ['uttarkhan', 'উত্তরখান'] },
  { name: 'Azampur, Uttara', district: 'Dhaka', lat: 23.8679, lng: 90.4002, isDhakaRegion: true, aliases: ['azampur', 'আজমপুর'] },
  { name: 'Abdullahpur, Uttara', district: 'Dhaka', lat: 23.8819, lng: 90.4017, isDhakaRegion: true, aliases: ['abdullahpur', 'আব্দুল্লাহপুর'] },
  { name: 'Mirpur', district: 'Dhaka', lat: 23.8067, lng: 90.3687, isDhakaRegion: true, aliases: ['mirpur', 'মিরপুর'] },
  { name: 'Mirpur 10', district: 'Dhaka', lat: 23.8069, lng: 90.3687, isDhakaRegion: true, aliases: ['mirpur 10', 'mirpur-10', 'মিরপুর ১০', 'মিরপুর-১০'] },
  { name: 'Mirpur 11', district: 'Dhaka', lat: 23.8186, lng: 90.3654, isDhakaRegion: true, aliases: ['mirpur 11', 'mirpur-11', 'মিরপুর ১১', 'মিরপুর-১১'] },
  { name: 'Mirpur 12', district: 'Dhaka', lat: 23.8295, lng: 90.3645, isDhakaRegion: true, aliases: ['mirpur 12', 'mirpur-12', 'মিরপুর ১২', 'মিরপুর-১২'] },
  { name: 'Mirpur 1', district: 'Dhaka', lat: 23.7956, lng: 90.3537, isDhakaRegion: true, aliases: ['mirpur 1', 'mirpur-1', 'মিরপুর ১', 'মিরপুর-১'] },
  { name: 'Mirpur 2', district: 'Dhaka', lat: 23.8042, lng: 90.3612, isDhakaRegion: true, aliases: ['mirpur 2', 'mirpur-2', 'মিরপুর ২', 'মিরপুর-২'] },
  { name: 'Mirpur DOHS', district: 'Dhaka', lat: 23.8371, lng: 90.3712, isDhakaRegion: true, aliases: ['mirpur dohs', 'মিরপুর ডিওএইচএস'] },
  { name: 'Pallabi', district: 'Dhaka', lat: 23.8266, lng: 90.3665, isDhakaRegion: true, aliases: ['pallabi', 'পল্লবী'] },
  { name: 'Kazipara', district: 'Dhaka', lat: 23.7966, lng: 90.3736, isDhakaRegion: true, aliases: ['kazipara', 'কাজীপাড়া', 'কাজীপাড়া'] },
  { name: 'Shewrapara', district: 'Dhaka', lat: 23.7916, lng: 90.3755, isDhakaRegion: true, aliases: ['shewrapara', 'শেওড়াপাড়া', 'শেওড়াপাড়া'] },
  { name: 'Kafrul', district: 'Dhaka', lat: 23.7971, lng: 90.3863, isDhakaRegion: true, aliases: ['kafrul', 'কাফরুল'] },
  { name: 'Cantonment, Dhaka', district: 'Dhaka', lat: 23.8165, lng: 90.4027, isDhakaRegion: true, aliases: ['cantonment', 'সেনানিবাস', 'ক্যান্টনমেন্ট'] },
  { name: 'Gulshan', district: 'Dhaka', lat: 23.7925, lng: 90.4078, isDhakaRegion: true, aliases: ['gulshan', 'গুলশান'] },
  { name: 'Banani', district: 'Dhaka', lat: 23.7937, lng: 90.4066, isDhakaRegion: true, aliases: ['banani', 'বনানী'] },
  { name: 'Baridhara', district: 'Dhaka', lat: 23.8012, lng: 90.4221, isDhakaRegion: true, aliases: ['baridhara', 'বারিধারা'] },
  { name: 'Bashundhara R/A', district: 'Dhaka', lat: 23.8191, lng: 90.4526, isDhakaRegion: true, aliases: ['bashundhara', 'basundhara', 'বসুন্ধরা'] },
  { name: 'Khilkhet', district: 'Dhaka', lat: 23.8315, lng: 90.4248, isDhakaRegion: true, aliases: ['khilkhet', 'খিলক্ষেত'] },
  { name: 'Nikunja', district: 'Dhaka', lat: 23.8323, lng: 90.4184, isDhakaRegion: true, aliases: ['nikunja', 'নিকুঞ্জ'] },
  { name: 'Badda', district: 'Dhaka', lat: 23.7806, lng: 90.4267, isDhakaRegion: true, aliases: ['badda', 'বাড্ডা', 'merul badda', 'middle badda'] },
  { name: 'Vatara', district: 'Dhaka', lat: 23.8027, lng: 90.4317, isDhakaRegion: true, aliases: ['vatara', 'bhatara', 'ভাটারা'] },
  { name: 'Rampura', district: 'Dhaka', lat: 23.7615, lng: 90.4207, isDhakaRegion: true, aliases: ['rampura', 'রামপুরা'] },
  { name: 'Banasree', district: 'Dhaka', lat: 23.7619, lng: 90.4342, isDhakaRegion: true, aliases: ['banasree', 'বনশ্রী'] },
  { name: 'Aftabnagar', district: 'Dhaka', lat: 23.7654, lng: 90.4408, isDhakaRegion: true, aliases: ['aftabnagar', 'আফতাবনগর'] },
  { name: 'Khilgaon', district: 'Dhaka', lat: 23.7518, lng: 90.4281, isDhakaRegion: true, aliases: ['khilgaon', 'খিলগাঁও'] },
  { name: 'Malibagh', district: 'Dhaka', lat: 23.7484, lng: 90.4126, isDhakaRegion: true, aliases: ['malibagh', 'মালিবাগ'] },
  { name: 'Moghbazar', district: 'Dhaka', lat: 23.7494, lng: 90.4027, isDhakaRegion: true, aliases: ['moghbazar', 'mogbazar', 'মগবাজার'] },
  { name: 'Dhanmondi', district: 'Dhaka', lat: 23.7465, lng: 90.376, isDhakaRegion: true, aliases: ['dhanmondi', 'ধানমন্ডি'] },
  { name: 'Kalabagan', district: 'Dhaka', lat: 23.7493, lng: 90.3827, isDhakaRegion: true, aliases: ['kalabagan', 'কলাবাগান'] },
  { name: 'Mohammadpur', district: 'Dhaka', lat: 23.7658, lng: 90.3587, isDhakaRegion: true, aliases: ['mohammadpur', 'মোহাম্মদপুর'] },
  { name: 'Lalmatia', district: 'Dhaka', lat: 23.7574, lng: 90.3696, isDhakaRegion: true, aliases: ['lalmatia', 'লালমাটিয়া', 'লালমাটিয়া'] },
  { name: 'Adabor', district: 'Dhaka', lat: 23.7711, lng: 90.3589, isDhakaRegion: true, aliases: ['adabor', 'আদাবর'] },
  { name: 'Shyamoli', district: 'Dhaka', lat: 23.7746, lng: 90.3654, isDhakaRegion: true, aliases: ['shyamoli', 'শ্যামলী'] },
  { name: 'Agargaon', district: 'Dhaka', lat: 23.7785, lng: 90.3792, isDhakaRegion: true, aliases: ['agargaon', 'আগারগাঁও'] },
  { name: 'Farmgate', district: 'Dhaka', lat: 23.7561, lng: 90.3872, isDhakaRegion: true, aliases: ['farmgate', 'ফার্মগেট'] },
  { name: 'Tejgaon', district: 'Dhaka', lat: 23.7615, lng: 90.3977, isDhakaRegion: true, aliases: ['tejgaon', 'তেজগাঁও'] },
  { name: 'Mohakhali', district: 'Dhaka', lat: 23.7778, lng: 90.4057, isDhakaRegion: true, aliases: ['mohakhali', 'মহাখালী'] },
  { name: 'Motijheel', district: 'Dhaka', lat: 23.733, lng: 90.4172, isDhakaRegion: true, aliases: ['motijheel', 'মতিঝিল'] },
  { name: 'Paltan', district: 'Dhaka', lat: 23.7359, lng: 90.4126, isDhakaRegion: true, aliases: ['paltan', 'পল্টন'] },
  { name: 'Shahbagh', district: 'Dhaka', lat: 23.7389, lng: 90.3958, isDhakaRegion: true, aliases: ['shahbagh', 'shahbag', 'শাহবাগ'] },
  { name: 'Lalbagh', district: 'Dhaka', lat: 23.7192, lng: 90.3881, isDhakaRegion: true, aliases: ['lalbagh', 'লালবাগ'] },
  { name: 'Wari', district: 'Dhaka', lat: 23.7186, lng: 90.4184, isDhakaRegion: true, aliases: ['wari', 'ওয়ারী', 'ওয়ারী'] },
  { name: 'Jatrabari', district: 'Dhaka', lat: 23.7104, lng: 90.4349, isDhakaRegion: true, aliases: ['jatrabari', 'যাত্রাবাড়ী', 'যাত্রাবাড়ী'] },
  { name: 'Demra', district: 'Dhaka', lat: 23.7228, lng: 90.4946, isDhakaRegion: true, aliases: ['demra', 'ডেমরা'] },
  { name: 'Keraniganj', district: 'Dhaka', lat: 23.6946, lng: 90.3358, isDhakaRegion: true, aliases: ['keraniganj', 'কেরানীগঞ্জ'] },
  { name: 'Savar', district: 'Dhaka', lat: 23.8583, lng: 90.2667, isDhakaRegion: true, aliases: ['savar', 'সাভার'] },
  { name: 'Ashulia', district: 'Dhaka', lat: 23.9022, lng: 90.3204, isDhakaRegion: true, aliases: ['ashulia', 'আশুলিয়া', 'আশুলিয়া', 'zirabo', 'জিরাবো'] },
  { name: 'Dhamrai', district: 'Dhaka', lat: 23.9122, lng: 90.2149, isDhakaRegion: true, aliases: ['dhamrai', 'ধামরাই'] },

  // Gazipur & Narayanganj Industrial Belts
  { name: 'Tongi', district: 'Gazipur', lat: 23.8979, lng: 90.4024, isDhakaRegion: true, aliases: ['tongi', 'টঙ্গী', 'টংগী'] },
  { name: 'Board Bazar, Gazipur', district: 'Gazipur', lat: 23.9491, lng: 90.3827, isDhakaRegion: true, aliases: ['board bazar', 'বোর্ড বাজার', 'বোর্ডবাজার'] },
  { name: 'Konabari, Gazipur', district: 'Gazipur', lat: 24.0048, lng: 90.3177, isDhakaRegion: true, aliases: ['konabari', 'কোনাবাড়ী', 'কোনাবাড়ী'] },
  { name: 'Kaliakoir, Gazipur', district: 'Gazipur', lat: 24.0725, lng: 90.2179, isDhakaRegion: true, aliases: ['kaliakoir', 'kaliakair', 'কালিয়াকৈর', 'কালিয়াকৈর'] },
  { name: 'Sreepur, Gazipur', district: 'Gazipur', lat: 24.2016, lng: 90.4789, isDhakaRegion: true, aliases: ['sreepur', 'শ্রীপুর'] },
  { name: 'Purbachal', district: 'Narayanganj', lat: 23.8492, lng: 90.5177, isDhakaRegion: true, aliases: ['purbachal', 'পূর্বাচল', 'rupganj', 'রূপগঞ্জ'] },
  { name: 'Fatullah, Narayanganj', district: 'Narayanganj', lat: 23.6431, lng: 90.4773, isDhakaRegion: true, aliases: ['fatullah', 'ফতুল্লা'] },
  { name: 'Siddhirganj, Narayanganj', district: 'Narayanganj', lat: 23.6798, lng: 90.5125, isDhakaRegion: true, aliases: ['siddhirganj', 'সিদ্ধিরগঞ্জ'] },

  // Chattogram Key Hubs
  { name: 'Agrabad, Chattogram', district: 'Chattogram', lat: 22.3237, lng: 91.8112, aliases: ['agrabad', 'আগ্রাবাদ'] },
  { name: 'GEC Circle, Chattogram', district: 'Chattogram', lat: 22.3591, lng: 91.8215, aliases: ['gec', 'gec circle', 'জিইসি'] },
  { name: 'Nasirabad, Chattogram', district: 'Chattogram', lat: 22.3652, lng: 91.8229, aliases: ['nasirabad', 'নাসিরাবাদ'] },
  { name: 'Halishahar, Chattogram', district: 'Chattogram', lat: 22.3372, lng: 91.7787, aliases: ['halishahar', 'হালিশহর'] },
  { name: 'Muradpur, Chattogram', district: 'Chattogram', lat: 22.3687, lng: 91.8323, aliases: ['muradpur', 'মুরাদপুর'] },
  { name: 'Patenga, Chattogram', district: 'Chattogram', lat: 22.2446, lng: 91.7975, aliases: ['patenga', 'পতেঙ্গা'] },

  // Sylhet Key Hubs
  { name: 'Zindabazar, Sylhet', district: 'Sylhet', lat: 24.8968, lng: 91.8698, aliases: ['zindabazar', 'জিন্দাবাজার'] },
  { name: 'Ambarkhana, Sylhet', district: 'Sylhet', lat: 24.9044, lng: 91.8691, aliases: ['ambarkhana', 'আম্বরখানা'] },
  { name: 'Shahjalal Upashahar, Sylhet', district: 'Sylhet', lat: 24.8878, lng: 91.8835, aliases: ['upashahar', 'shahjalal upashahar', 'উপশহর'] },
];

function containsAlias(lowerText: string, alias: string): boolean {
  const lowerAlias = alias.toLowerCase();
  if (/^[\x00-\x7F]+$/.test(lowerAlias)) {
    const escaped = lowerAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    return regex.test(lowerText);
  }
  return lowerText.includes(lowerAlias);
}

export function detectGazetteerMatch(text: string): {
  districtMatch?: GazetteerEntry;
  hubMatch?: GazetteerEntry;
  isDhakaRegion: boolean;
} {
  const normalized = toAsciiDigits(text).toLowerCase();
  let hubMatch: GazetteerEntry | undefined;
  let districtMatch: GazetteerEntry | undefined;

  for (const hub of BD_LOCAL_HUBS) {
    if (hub.aliases.some((alias) => containsAlias(normalized, alias))) {
      hubMatch = hub;
      break;
    }
  }

  for (const dist of BD_DISTRICTS) {
    if (dist.aliases.some((alias) => containsAlias(normalized, alias))) {
      districtMatch = dist;
      break;
    }
  }

  // Note: If text explicitly states a non-Dhaka district (e.g. "Chawkbazar, Chattogram"), override Dhaka hub ambiguity!
  if (districtMatch && !districtMatch.isDhakaRegion) {
    if (hubMatch && hubMatch.district !== districtMatch.district) {
      hubMatch = undefined;
    }
    return {
      districtMatch,
      hubMatch,
      isDhakaRegion: false,
    };
  }

  const isDhakaRegion = Boolean(hubMatch?.isDhakaRegion || districtMatch?.isDhakaRegion);
  return {
    districtMatch:
      districtMatch ||
      (hubMatch ? BD_DISTRICTS.find((d) => d.name === hubMatch!.district) : undefined),
    hubMatch,
    isDhakaRegion,
  };
}

// Replace matched Bengali district/hub names FIRST, then common address tokens cleanly into English
export function transliterateBengaliAddressToEnglish(input: string): string {
  let out = toAsciiDigits(input);

  // Replace longest Bengali aliases from districts & local hubs first (prevents "কক্সবাজার" -> "কক্সBazar")
  const aliasPairs: Array<{ alias: string; replacement: string }> = [];
  for (const entry of [...BD_LOCAL_HUBS, ...BD_DISTRICTS]) {
    for (const alias of entry.aliases) {
      if (!/^[\x00-\x7F]+$/.test(alias)) {
        aliasPairs.push({ alias, replacement: entry.name });
      }
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);
  for (const { alias, replacement } of aliasPairs) {
    if (out.includes(alias)) {
      out = out.split(alias).join(replacement);
    }
  }

  const compoundAndTokenReplacements: Array<[RegExp, string]> = [
    [/চকবাজার/g, 'Chawkbazar'],
    [/শিবগঞ্জ/g, 'Shibganj'],
    [/সাতমাথা/g, 'Satmatha'],
    [/কান্দিরপাড়|কান্দিরপাড়/g, 'Kandirpar'],
    [/মেডিকেল\s*কলেজ/g, 'Medical College'],
    [/সমুদ্র\s*সৈকত/g, 'Sea Beach'],
    [/সদর/g, 'Sadar'],
    [/সেক্টর/g, 'Sector'],
    [/সেঃ/g, 'Sector'],
    [/রোড/g, 'Road'],
    [/সড়ক|সড়ক/g, 'Road'],
    [/এভিনিউ|অ্যাভিনিউ/g, 'Avenue'],
    [/ব্লক/g, 'Block'],
    [/লেন/g, 'Lane'],
    [/থানা/g, 'Thana'],
    [/উপজেলা/g, 'Upazila'],
    [/জেলা/g, 'District'],
    [/পৌরসভা/g, 'Pourashava'],
    [/ইউনিয়ন|ইউনিয়ন/g, 'Union'],
    [/ওয়ার্ড|ওয়ার্ড/g, 'Ward'],
    [/বাজার/g, 'Bazar'],
    [/চৌরাস্তা/g, 'Chowrasta'],
    [/মোড়|মোড়/g, 'More'],
    [/গেট/g, 'Gate'],
    [/স্টেশন/g, 'Station'],
    [/কলেজ/g, 'College'],
    [/হাসপাতাল/g, 'Hospital'],
    [/মসজিদ/g, 'Mosque'],
    [/মার্কেট/g, 'Market'],
    [/হাউজিং/g, 'Housing'],
    [/সোসাইটি/g, 'Society'],
    [/টাওয়ার|টাওয়ার/g, 'Tower'],
    [/নগর/g, 'Nagar'],
    [/এলাকা/g, 'Area'],
    [/বাংলাদেশ/g, 'Bangladesh'],
  ];

  for (const [pattern, replacement] of compoundAndTokenReplacements) {
    out = out.replace(pattern, replacement);
  }

  return out.replace(/\s{2,}/g, ' ').replace(/\s*,\s*,+/g, ', ').trim();
}

export function extractDirectCoordinates(rawText: string): { lat: number; lng: number } | null {
  const ascii = toAsciiDigits(rawText).trim();

  // Decimal lat, lng pair (e.g. "23.7997, 90.3372" or "@23.7997,90.3372" or "q=23.7997,90.3372")
  const decimalRegex = /(-?\d{1,2}\.\d{3,8})\s*[,;\s]+\s*(-?\d{1,3}\.\d{3,8})/g;
  let m: RegExpExecArray | null;
  while ((m = decimalRegex.exec(ascii)) !== null) {
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (isInsideBangladesh(lat, lng)) {
      return { lat, lng };
    }
  }

  // Google Maps protobuf URL pattern !3dLAT!4dLNG
  const protoMatch = /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(ascii);
  if (protoMatch) {
    const lat = Number(protoMatch[1]);
    const lng = Number(protoMatch[2]);
    if (isInsideBangladesh(lat, lng)) {
      return { lat, lng };
    }
  }

  // DMS coordinates e.g. 23°47'58.9"N 90°20'13.9"E
  const dmsRegex =
    /(\d{1,2})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*[Nn]\s*[,;\s]+\s*(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*[Ee]/;
  const dms = dmsRegex.exec(ascii);
  if (dms) {
    const lat = Number(dms[1]) + Number(dms[2]) / 60 + Number(dms[3]) / 3600;
    const lng = Number(dms[4]) + Number(dms[5]) / 60 + Number(dms[6]) / 3600;
    if (isInsideBangladesh(lat, lng)) {
      return { lat, lng };
    }
  }

  return null;
}

export async function resolveGoogleMapsUrlIfPresent(
  rawText: string
): Promise<{ coords: { lat: number; lng: number } | null; placeHint?: string; resolvedUrl?: string }> {
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  const urls = rawText.match(urlRegex) || [];
  const mapUrl = urls.find((u) =>
    /maps\.app\.goo\.gl|goo\.gl\/maps|google\.[^/]+\/maps|maps\.google\.com/i.test(u)
  );
  if (!mapUrl) {
    return { coords: null };
  }

  // Check coordinates directly inside URL first
  const inlineCoords = extractDirectCoordinates(decodeURIComponent(mapUrl));
  if (inlineCoords) {
    return { coords: inlineCoords, resolvedUrl: mapUrl };
  }

  let finalUrl = mapUrl;
  try {
    const resp = await fetch(mapUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ShebaTech-Ops/1.0)',
      },
    });
    if (resp.url) {
      finalUrl = resp.url;
    }
    const decodedFinal = decodeURIComponent(finalUrl);
    const coords = extractDirectCoordinates(decodedFinal);
    if (coords) {
      return { coords, resolvedUrl: finalUrl };
    }

    // Try extracting place query from `/maps/place/<Place+Name>/` or `?q=<Place>`
    const placeMatch = /\/maps\/place\/([^/@?]+)/i.exec(decodedFinal);
    if (placeMatch?.[1]) {
      const hint = placeMatch[1].replace(/\+/g, ' ').trim();
      return { coords: null, placeHint: hint, resolvedUrl: finalUrl };
    }
    const qMatch = /[?&](?:q|query)=([^&]+)/i.exec(decodedFinal);
    if (qMatch?.[1]) {
      const hint = qMatch[1].replace(/\+/g, ' ').trim();
      const qCoords = extractDirectCoordinates(hint);
      if (qCoords) return { coords: qCoords, resolvedUrl: finalUrl };
      return { coords: null, placeHint: hint, resolvedUrl: finalUrl };
    }
  } catch {
    // Redirect expansion failed cleanly — let caller continue parsing remaining text
  }

  return { coords: null, resolvedUrl: finalUrl };
}

export function extractPhoneAnchorContext(rawText: string): {
  detectedPhone: string;
  postPhoneCandidate: string;
  prePhoneLine: string;
} | null {
  const normalizedDigitsText = toAsciiDigits(rawText);
  const bdPhoneRegex = /(?:\+?88[-\s]?0|0)1[3-9](?:[-\s.]?\d){8}\b/;
  const match = bdPhoneRegex.exec(normalizedDigitsText);
  if (!match || match.index === undefined) {
    return null;
  }

  const detectedPhone = normalizedDigitsText
    .slice(match.index, match.index + match[0].length)
    .replace(/[^\d+]/g, '');

  const beforeLines = rawText
    .slice(0, match.index)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const prePhoneLine = beforeLines.length > 0 ? beforeLines[beforeLines.length - 1] : '';

  const afterMatch = rawText
    .slice(match.index + match[0].length)
    .replace(/^[\s,.:;\-–—|()]+/, '');

  const postLines = afterMatch
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => Boolean(line) && !isServiceOrNoteLine(line))
    .slice(0, 2);

  const postPhoneCandidate = postLines.join(', ').slice(0, 260).trim();
  return {
    detectedPhone,
    postPhoneCandidate,
    prePhoneLine,
  };
}

function isServiceOrNoteLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;

  const hasGeoCue =
    /(?:road|rd|sector|sec|block|blk|avenue|ave|lane|street|housing|city|bazar|bazaar|more|chowrasta|thana|upazila|district|dhaka|uttara|mirpur|gulshan|banani|dhanmondi|mohammadpur|gazipur|tongi|savar|chattogram|chittagong|sylhet|cumilla|comilla|bogura|bogra|rajshahi|khulna|barishal|rangpur|mymensingh|narayanganj|রোড|সড়ক|সড়ক|সেক্টর|ব্লক|এভিনিউ|থানা|উপজেলা|জেলা|বাজার|মোড়|মোড়|চৌরাস্তা|ঢাকা|উত্তরা|মিরপুর|গাজীপুর|টঙ্গী|সাভার|চট্টগ্রাম|সিলেট|কুমিল্লা|বগুড়া|বগুড়া|রংপুর|খুলনা|বরিশাল|রাজশাহী|পটুয়াখালী)/i.test(
      trimmed
    );
  if (hasGeoCue) return false;

  if (
    /^(?:problem|issue|service|note|notes|bill|charge|price|amount|date|time|status|assigned|technician|worker|job\s*id|ticket|সমস্যা|নোট|বিল|টাকা|চার্জ|তারিখ|সার্ভিস|কাজ|টেকনিশিয়ান|টেকনিশিয়ান|জব\s*আইডি)\s*[:\-–]/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (
    /(?:\b(?:taka|tk|bdt|geyser|ac\s+service|ac\s+install|water\s+heater|ips|fridge|plumbing|leakage|servicing|repair|cleaning)\b|টাকা|৳|সার্ভিসিং|মেরামত|ইনস্টল|গিজার|ওয়াটার\s*হিটার|এসি\s*সার্ভিস|সমস্যা)/i.test(
      trimmed
    ) &&
    trimmed.split(/\s+/).length <= 12
  ) {
    return true;
  }
  return false;
}

function stripCustomerNoiseTokens(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/(?:\+?88[-\s]?0|0)1[3-9](?:[-\s.]?\d){8}\b/g, ' ')
    .replace(/(?:০)[১][৩-৯](?:[-\s.]?[০-৯]){8}/g, ' ')
    .replace(
      /(?:^|[\s,])(?:name|customer|client|phone|mobile|cell|contact|bill|taka|price|amount|service|problem|issue|note|job\s*id|নাম|গ্রাহক|কাস্টমার|ফোন|মোবাইল|বিল|টাকা|সমস্যা|নোট|সার্ভিস)\s*[:\-–=]\s*[^\n,;]+/gi,
      ' '
    )
    .replace(/(?:address|location|ঠিকানা|লোকেশন)\s*[:\-–=]\s*/gi, ' ')
    .replace(/\b\d+\s*(?:tk|taka|bdt)\b/gi, ' ')
    .replace(/[০-৯0-9]+\s*(?:টাকা|৳)/g, ' ')
    .replace(/(?:এসি\s*সার্ভিসিং|গিজার\s*সমস্যা|ওয়াটার\s*হিটার\s*সমস্যা|প্লাম্বিং\s*কাজ)/gi, ' ')
    .replace(/[\[\]()]/g, ', ')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/^[,\s.:;\-–|]+|[,\s.:;\-–|]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildProgressiveSearchVariants(
  cleanAddress: string,
  extraEnglishForm?: string,
  matchedDistrict?: GazetteerEntry,
  matchedHub?: GazetteerEntry,
  isDhakaRegion?: boolean
): { primary: string; variants: string[]; fallbackAddress: string; areaOrCity: string } {
  const districtSuffix = matchedDistrict
    ? `${matchedDistrict.name}, Bangladesh`
    : isDhakaRegion
      ? 'Dhaka, Bangladesh'
      : 'Bangladesh';

  const hasDistrictMention = (text: string): boolean => {
    if (!matchedDistrict) return false;
    const low = text.toLowerCase();
    return matchedDistrict.aliases.some((alias) => containsAlias(low, alias));
  };

  const ensureSuffix = (addr: string): string => {
    const trimmed = addr.replace(/^[,\s.-]+|[,\s.-]+$/g, '').trim();
    if (!trimmed) return districtSuffix;
    if (/bangladesh|বাংলাদেশ/i.test(trimmed)) return trimmed;
    if (matchedDistrict && hasDistrictMention(trimmed)) {
      return `${trimmed}, Bangladesh`;
    }
    if (matchedDistrict) {
      return `${trimmed}, ${matchedDistrict.name}, Bangladesh`;
    }
    if (isDhakaRegion) {
      return /\b(dhaka|gazipur|uttara|tongi|savar|narayanganj)\b/i.test(trimmed)
        ? `${trimmed}, Bangladesh`
        : `${trimmed}, Dhaka, Bangladesh`;
    }
    return `${trimmed}, Bangladesh`;
  };

  const englishCoreForPrimary = transliterateBengaliAddressToEnglish(cleanAddress);
  const primary = ensureSuffix(cleanAddress);
  const candidates: string[] = [];

  if (extraEnglishForm && extraEnglishForm.trim()) {
    candidates.push(ensureSuffix(extraEnglishForm));
  }
  if (englishCoreForPrimary && englishCoreForPrimary.toLowerCase() !== cleanAddress.toLowerCase()) {
    candidates.push(ensureSuffix(englishCoreForPrimary));
  }

  // Strip country/district tail and step up progressively from comma parts
  const coreOnly = cleanAddress
    .replace(/,?\s*bangladesh\s*$/i, '')
    .replace(/^[,\s.-]+|[,\s.-]+$/g, '')
    .trim();
  const parts = coreOnly
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length > 1);

  if (parts.length >= 3) {
    candidates.push(ensureSuffix(parts.slice(1).join(', ')));
  }
  if (parts.length >= 2) {
    candidates.push(ensureSuffix(parts.slice(-2).join(', ')));
  }

  // English variants of parts
  const englishCore = transliterateBengaliAddressToEnglish(coreOnly);
  if (englishCore && englishCore.toLowerCase() !== coreOnly.toLowerCase()) {
    candidates.push(ensureSuffix(englishCore));
    const engParts = englishCore
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 1);
    if (engParts.length >= 2) {
      candidates.push(ensureSuffix(engParts.slice(-2).join(', ')));
    }
  }

  if (matchedHub) {
    candidates.push(
      matchedHub.district && !containsAlias(matchedHub.name.toLowerCase(), matchedHub.district)
        ? `${matchedHub.name}, ${matchedHub.district}, Bangladesh`
        : `${matchedHub.name}, Bangladesh`
    );
  }
  if (matchedDistrict) {
    candidates.push(`${matchedDistrict.name}, Bangladesh`);
  }

  const fallbackAddress =
    (matchedHub
      ? matchedHub.district && !containsAlias(matchedHub.name.toLowerCase(), matchedHub.district)
        ? `${matchedHub.name}, ${matchedHub.district}, Bangladesh`
        : `${matchedHub.name}, Bangladesh`
      : undefined) ||
    (matchedDistrict ? `${matchedDistrict.name}, Bangladesh` : undefined) ||
    ensureSuffix(parts[parts.length - 1] || cleanAddress);

  const seen = new Set<string>([primary.toLowerCase()]);
  const uniqueVariants: string[] = [];
  for (const cand of candidates) {
    const t = cand.trim();
    const low = t.toLowerCase();
    if (!t || seen.has(low)) continue;
    seen.add(low);
    uniqueVariants.push(t);
  }

  const areaOrCity =
    matchedHub?.name ||
    matchedDistrict?.name ||
    (parts.length >= 2 ? parts[parts.length - 1] : parts[0]) ||
    'Bangladesh';

  return {
    primary,
    variants: uniqueVariants.slice(0, 6),
    fallbackAddress,
    areaOrCity,
  };
}

export function deterministicExtractBangladeshAddress(rawText: string): ParsedBangladeshTicket {
  const trimmed = rawText.trim();
  const phoneAnchor = extractPhoneAnchorContext(trimmed);
  let detectedCustomerPhone = phoneAnchor?.detectedPhone || '';
  let detectedCustomerName = '';

  // Check explicit label lines first
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const nameMatch = /^(?:name|customer|client|নাম|গ্রাহকের নাম|কাস্টমার)\s*[:\-–=]\s*(.+)$/i.exec(line);
    if (nameMatch?.[1] && !detectedCustomerName) {
      detectedCustomerName = nameMatch[1].trim();
    }
  }

  // Fallback name detection: line right before mobile number if short & non-geo
  if (!detectedCustomerName && phoneAnchor?.prePhoneLine) {
    const cand = phoneAnchor.prePhoneLine
      .replace(/^(?:name|customer|নাম)\s*[:\-–=]\s*/i, '')
      .trim();
    if (cand.length >= 2 && cand.length <= 45 && !isServiceOrNoteLine(cand) && !/\d{4,}/.test(cand)) {
      detectedCustomerName = cand;
    }
  }

  // Extract explicit address line if labeled
  let chosenAddressRaw = '';
  for (const line of lines) {
    const addrLabelMatch = /^(?:address|location|area|ঠিকানা|লোকেশন|এলাকা)\s*[:\-–=]\s*(.+)$/i.exec(line);
    if (addrLabelMatch?.[1]) {
      chosenAddressRaw = addrLabelMatch[1].trim();
      break;
    }
  }

  // Next priority: post-phone lines that are NOT repair/note lines
  if (!chosenAddressRaw && phoneAnchor?.postPhoneCandidate) {
    const postClean = stripCustomerNoiseTokens(phoneAnchor.postPhoneCandidate);
    if (postClean.length >= 3 && !isServiceOrNoteLine(postClean)) {
      chosenAddressRaw = postClean;
    }
  }

  // Next priority: combine all geo/address lines across the ticket
  if (!chosenAddressRaw) {
    const geoLines = lines.filter((line) => {
      if (/^(?:name|customer|client|phone|mobile|cell|নাম|ফোন|মোবাইল|জব\s*আইডি|job\s*id)\s*[:\-–=]/i.test(line)) {
        return false;
      }
      if (detectedCustomerName && line === detectedCustomerName) return false;
      if (isServiceOrNoteLine(line)) return false;
      return stripCustomerNoiseTokens(line).length >= 3;
    });
    chosenAddressRaw = (geoLines.length > 0 ? geoLines : lines).join(', ');
  }

  const fullAddress = stripCustomerNoiseTokens(chosenAddressRaw) || stripCustomerNoiseTokens(trimmed) || trimmed;
  const strippedClean = stripHouseAndFlatNumbers(fullAddress) || fullAddress;

  // Detect Bangladesh region/district/hub anywhere in ticket or extracted address
  const regionDetection = detectGazetteerMatch(`${fullAddress} ${trimmed}`);
  const englishTranslit = transliterateBengaliAddressToEnglish(strippedClean);

  const built = buildProgressiveSearchVariants(
    strippedClean,
    englishTranslit,
    regionDetection.districtMatch,
    regionDetection.hubMatch,
    regionDetection.isDhakaRegion
  );

  return {
    cleanAddress: built.primary,
    searchVariants: built.variants,
    fallbackAddress: built.fallbackAddress,
    fullAddress,
    areaOrCity: built.areaOrCity,
    removedDetailsSummary: 'হাউস/ফ্ল্যাট নং, নাম ও ফোন বাদ দিয়ে সম্পূর্ণ বাংলাদেশ লোকেশন বিশ্লেষণ সম্পন্ন হয়েছে',
    detectedCustomerName,
    detectedCustomerPhone,
    isDhakaRegion: regionDetection.isDhakaRegion,
    matchedDistrict: regionDetection.hubMatch || regionDetection.districtMatch,
  };
}

// ---------- OpenStreetMap Nominatim + Photon Nationwide Bangladesh Fallback ----------
const OSM_CACHE = new Map<string, { value: ServerGeoResult | null; expiresAt: number }>();
const OSM_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function approxDistKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111;
  const dLng = (lng2 - lng1) * 102;
  return Math.hypot(dLat, dLng);
}

function matchesTargetDistrict(
  lat: number,
  lng: number,
  label: string,
  targetDistrict?: GazetteerEntry
): boolean {
  if (!targetDistrict) return true;
  const low = label.toLowerCase();
  if (targetDistrict.aliases.some((a) => containsAlias(low, a))) {
    // Wait: "Khulna Division" contains "Khulna" even for Jashore; also verify reasonable district distance (< 75km)
    return approxDistKm(lat, lng, targetDistrict.lat, targetDistrict.lng) <= 75;
  }
  return approxDistKm(lat, lng, targetDistrict.lat, targetDistrict.lng) <= 55;
}

async function queryNominatimBangladesh(
  query: string,
  targetDistrict?: GazetteerEntry
): Promise<ServerGeoResult | null> {
  const cacheKey = `nom:${targetDistrict?.name || 'any'}:${query.toLowerCase()}`;
  const cached = OSM_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.value;

  try {
    const url =
      'https://nominatim.openstreetmap.org/search?' +
      new URLSearchParams({
        q: query,
        countrycodes: 'bd',
        format: 'jsonv2',
        limit: '6',
        addressdetails: '1',
      }).toString();

    const resp = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(4000),
      headers: {
        'User-Agent': 'ShebaTech-FleetOps/1.0 (https://shebatech.local)',
        'Accept-Language': 'en,bn;q=0.8',
      },
    });
    if (!resp.ok) {
      return null;
    }

    const items = (await resp.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
      place_id?: number;
    }>;

    const validItems = (items || []).filter((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      return isInsideBangladesh(lat, lng);
    });

    const preferred =
      validItems.find((item) =>
        matchesTargetDistrict(Number(item.lat), Number(item.lon), item.display_name || '', targetDistrict)
      ) || (!targetDistrict ? validItems[0] : undefined);

    const result: ServerGeoResult | null = preferred
      ? {
          lat: Number(preferred.lat),
          lng: Number(preferred.lon),
          formattedAddress: preferred.display_name || query,
          placeId: preferred.place_id ? `osm:${preferred.place_id}` : '',
          source: 'geocode',
        }
      : null;

    OSM_CACHE.set(cacheKey, { value: result, expiresAt: Date.now() + OSM_CACHE_TTL_MS });
    return result;
  } catch {
    return null;
  }
}

async function queryPhotonBangladesh(
  query: string,
  targetDistrict?: GazetteerEntry
): Promise<ServerGeoResult | null> {
  const cacheKey = `pho:${targetDistrict?.name || 'any'}:${query.toLowerCase()}`;
  const cached = OSM_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.value;

  try {
    const url =
      'https://photon.komoot.io/api/?' +
      new URLSearchParams({
        q: query,
        limit: '6',
        bbox: `${BANGLADESH_BOUNDS.minLng},${BANGLADESH_BOUNDS.minLat},${BANGLADESH_BOUNDS.maxLng},${BANGLADESH_BOUNDS.maxLat}`,
        lang: 'en',
      }).toString();

    const resp = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(3500),
      headers: {
        'User-Agent': 'ShebaTech-FleetOps/1.0',
      },
    });
    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          name?: string;
          street?: string;
          district?: string;
          city?: string;
          county?: string;
          state?: string;
          country?: string;
          osm_id?: number;
        };
      }>;
    };

    const validFeatures = (data.features || []).filter((f) => {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) return false;
      return isInsideBangladesh(coords[1], coords[0]);
    });

    const formatPhotonLabel = (p: NonNullable<(typeof validFeatures)[number]['properties']>) =>
      [p.name, p.street, p.district, p.city || p.county, p.state, p.country]
        .filter((x): x is string => Boolean(x && x.trim()))
        .filter((val, idx, arr) => arr.indexOf(val) === idx)
        .join(', ');

    const preferred =
      validFeatures.find((f) => {
        const coords = f.geometry!.coordinates!;
        const label = formatPhotonLabel(f.properties || {});
        return matchesTargetDistrict(coords[1], coords[0], label, targetDistrict);
      }) || (!targetDistrict ? validFeatures[0] : undefined);

    if (!preferred?.geometry?.coordinates) {
      OSM_CACHE.set(cacheKey, { value: null, expiresAt: Date.now() + OSM_CACHE_TTL_MS });
      return null;
    }

    const [lng, lat] = preferred.geometry.coordinates;
    const p = preferred.properties || {};

    const result: ServerGeoResult = {
      lat,
      lng,
      formattedAddress: formatPhotonLabel(p) || query,
      placeId: p.osm_id ? `photon:${p.osm_id}` : '',
      source: 'geocode',
    };

    OSM_CACHE.set(cacheKey, { value: result, expiresAt: Date.now() + OSM_CACHE_TTL_MS });
    return result;
  } catch {
    return null;
  }
}

export async function geocodeBangladeshFallbackChain(
  queries: string[],
  rawContextText?: string
): Promise<ServerGeoResult | null> {
  const uniqueQueries: string[] = [];
  const seen = new Set<string>();
  for (const q of queries) {
    const trimmed = q.trim();
    if (!trimmed) continue;
    const low = trimmed.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    uniqueQueries.push(trimmed);
  }

  const region = detectGazetteerMatch(`${uniqueQueries.join(' ')} ${rawContextText || ''}`);
  const targetDistrict = region.districtMatch;

  // Prefer English-transliterated queries first so OSM matches local lanes accurately inside the right district
  const prioritizedQueries = [...uniqueQueries].sort((a, b) => {
    const aAscii = /^[\x00-\x7F]+$/.test(a) ? 0 : 1;
    const bAscii = /^[\x00-\x7F]+$/.test(b) ? 0 : 1;
    return aAscii - bAscii;
  });

  // Try progressive queries against Nominatim + Photon within matching Bangladesh district
  for (const query of prioritizedQueries.slice(0, 5)) {
    const [nom, pho] = await Promise.allSettled([
      queryNominatimBangladesh(query, targetDistrict),
      queryPhotonBangladesh(query, targetDistrict),
    ]);
    if (nom.status === 'fulfilled' && nom.value) return nom.value;
    if (pho.status === 'fulfilled' && pho.value) return pho.value;
  }

  // Final guaranteed deterministic safeguard: match any of Bangladesh's 64 districts / major hubs
  const gazMatch = region.hubMatch || region.districtMatch;
  if (gazMatch) {
    return {
      lat: gazMatch.lat,
      lng: gazMatch.lng,
      formattedAddress:
        gazMatch.name === gazMatch.district
          ? `${gazMatch.name}, Bangladesh`
          : `${gazMatch.name}, ${gazMatch.district}, Bangladesh`,
      placeId: '',
      source: 'geocode',
    };
  }

  return null;
}
