// Mock data. The hotels are real, but every price here is invented.
// The comments say which supplier should win, so each city shows one case.
import type { Hotel } from './types';

export const hotelsByCity: Record<string, { A: Hotel[]; B: Hotel[] }> = {
  // B is cheaper
  delhi: {
    A: [
      { hotelId: 'A-DEL-1', name: 'The Imperial', price: 18500 },
      { hotelId: 'A-DEL-2', name: 'The Leela Palace New Delhi', price: 21000 },
    ],
    B: [
      { hotelId: 'B-DEL-1', name: 'The Imperial', price: 17200 },
      { hotelId: 'B-DEL-2', name: 'Taj Mahal, New Delhi', price: 19800 },
    ],
  },
  // A is cheaper
  mumbai: {
    A: [
      { hotelId: 'A-BOM-1', name: 'The Taj Mahal Palace', price: 24500 },
      { hotelId: 'A-BOM-2', name: 'Trident Nariman Point', price: 14800 },
    ],
    B: [
      { hotelId: 'B-BOM-1', name: 'The Taj Mahal Palace', price: 23900 },
      { hotelId: 'B-BOM-2', name: 'Trident Nariman Point', price: 15600 },
    ],
  },
  // B is cheaper
  bengaluru: {
    A: [
      { hotelId: 'A-BLR-1', name: 'The Leela Palace Bengaluru', price: 19500 },
      { hotelId: 'A-BLR-2', name: 'ITC Gardenia', price: 13900 },
    ],
    B: [
      { hotelId: 'B-BLR-1', name: 'ITC Gardenia', price: 13200 },
      { hotelId: 'B-BLR-2', name: 'Taj West End', price: 17800 },
    ],
  },
  // B is cheaper
  chennai: {
    A: [
      { hotelId: 'A-MAA-1', name: 'ITC Grand Chola', price: 14500 },
      { hotelId: 'A-MAA-2', name: 'The Leela Palace Chennai', price: 13800 },
    ],
    B: [
      { hotelId: 'B-MAA-1', name: 'ITC Grand Chola', price: 13500 },
      { hotelId: 'B-MAA-2', name: 'Taj Coromandel', price: 14200 },
    ],
  },
  // A is cheaper
  hyderabad: {
    A: [
      { hotelId: 'A-HYD-1', name: 'Taj Falaknuma Palace', price: 42000 },
      { hotelId: 'A-HYD-2', name: 'ITC Kohenur', price: 12900 },
    ],
    B: [
      { hotelId: 'B-HYD-1', name: 'Taj Falaknuma Palace', price: 40500 },
      { hotelId: 'B-HYD-2', name: 'ITC Kohenur', price: 13400 },
    ],
  },
  // Only A has hotels
  kolkata: {
    A: [
      { hotelId: 'A-CCU-1', name: 'The Oberoi Grand', price: 12800 },
      { hotelId: 'A-CCU-2', name: 'ITC Royal Bengal', price: 13600 },
    ],
    B: [],
  },
  // A tie, so A wins
  goa: {
    A: [
      { hotelId: 'A-GOI-1', name: 'Taj Exotica Resort & Spa', price: 22000 },
      { hotelId: 'A-GOI-2', name: 'Taj Fort Aguada Resort & Spa', price: 19000 },
    ],
    B: [{ hotelId: 'B-GOI-1', name: 'Taj Fort Aguada Resort & Spa', price: 19000 }],
  },
  // A is cheaper
  jaipur: {
    A: [
      { hotelId: 'A-JAI-1', name: 'Rambagh Palace', price: 48000 },
      { hotelId: 'A-JAI-2', name: 'The Oberoi Rajvilas', price: 45000 },
    ],
    B: [{ hotelId: 'B-JAI-1', name: 'Rambagh Palace', price: 46500 }],
  },
  // B is cheaper
  udaipur: {
    A: [
      { hotelId: 'A-UDR-1', name: 'Taj Lake Palace', price: 52000 },
      { hotelId: 'A-UDR-2', name: 'The Oberoi Udaivilas', price: 49500 },
    ],
    B: [
      { hotelId: 'B-UDR-1', name: 'Taj Lake Palace', price: 50500 },
      { hotelId: 'B-UDR-2', name: 'The Oberoi Udaivilas', price: 47800 },
    ],
  },
  // Only B has hotels
  agra: {
    A: [],
    B: [
      { hotelId: 'B-AGR-1', name: 'The Oberoi Amarvilas', price: 46000 },
      { hotelId: 'B-AGR-2', name: 'ITC Mughal', price: 11200 },
    ],
  },
};
