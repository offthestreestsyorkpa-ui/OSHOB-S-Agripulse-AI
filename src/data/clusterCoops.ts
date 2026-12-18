export interface ClusterCoopMeta {
  coops: string[];
  crops: { name: string; variety: string }[];
  defaultGps: { lat: number; lon: number; label: string };
}

export const CLUSTER_COOPS: Record<string, ClusterCoopMeta> = {
  south_west: {
    coops: [
      'Abeokuta North Cassava Union',
      'Ikenne Remo Starch Co-op',
      'Obafemi Owode Maize Growers',
      'Ijebu-Ode Cocoa Farmers Association',
    ],
    crops: [
      { name: 'Cassava', variety: 'TME 419 (High Dry-Matter)' },
      { name: 'Maize', variety: 'White Hybrid (SAMMAZ 52)' },
      { name: 'Cocoa', variety: 'CRIN TC Series Hybrid' },
      { name: 'Vegetables', variety: 'Telfairia / Amaranth' },
    ],
    defaultGps: { lat: 7.1557, lon: 3.3458, label: '7.1557° N, 3.3458° E (Abeokuta North Cluster)' },
  },
  north_west: {
    coops: [
      'Makarfi Grain Producers Alliance',
      'Zaria Tomato Outgrower Scheme',
      'Dawanau Grain Traders Co-op',
      'Bakori Cotton & Maize Union',
    ],
    crops: [
      { name: 'Grain Maize', variety: 'SAMMAZ 15 (Drought Tolerant)' },
      { name: 'Tomato', variety: 'Roma VF / UC82B Processing' },
      { name: 'Soybean', variety: 'TGX 1448-2E' },
      { name: 'Sorghum', variety: 'Samso 20' },
    ],
    defaultGps: { lat: 11.0855, lon: 7.7199, label: '11.0855° N, 7.7199° E (Zaria/Makarfi Agro-Belt)' },
  },
  north_central: {
    coops: [
      'Zaki Biam Yam Producers Association',
      'Makurdi Confluence Rice Co-op',
      'Keffi Sesame Outgrowers',
      'Bida Basin Agro Alliance',
    ],
    crops: [
      { name: 'White Guinea Yam', variety: 'Hembakwase / Dan Onitsha' },
      { name: 'Paddy Rice', variety: 'FARO 44 (Lowland Sipi)' },
      { name: 'Sesame', variety: 'NCRIBEN-01M White' },
      { name: 'Soybean', variety: 'TGX 1987-10F' },
    ],
    defaultGps: { lat: 7.5255, lon: 9.6105, label: '7.5255° N, 9.6105° E (Zaki Biam Yam Hub)' },
  },
  south_east: {
    coops: [
      'Abakaliki Rice Mill Farmers Alliance',
      'Anambra River Basin Co-op',
      'Nsukka Yellow Pepper Growers',
      'Ohafia Cassava Union',
    ],
    crops: [
      { name: 'Lowland Rice', variety: 'FARO 52 / Abakaliki Special' },
      { name: 'Cassava', variety: 'TMS 98/0505 Pro-Vitamin A' },
      { name: 'Yellow Pepper', variety: 'Nsukka Aromatic Heritage' },
      { name: 'Yam', variety: 'Igbo White Tuber' },
    ],
    defaultGps: { lat: 6.3249, lon: 8.1137, label: '6.3249° N, 8.1137° E (Abakaliki Rice Basin)' },
  },
  south_south: {
    coops: [
      'Edo Oil Palm Smallholder League',
      'Delta Plantain Growers Union',
      'Cross River Cocoa & Oil Palm Federation',
      'Ovia Rubber Outgrowers',
    ],
    crops: [
      { name: 'Oil Palm', variety: 'NIFOR Tenera Hybrid' },
      { name: 'Plantain', variety: 'Agbagba Giant Horn' },
      { name: 'Cassava', variety: 'TME 419' },
      { name: 'Rubber', variety: 'NIG 800 Series' },
    ],
    defaultGps: { lat: 6.3350, lon: 5.6037, label: '6.3350° N, 5.6037° E (Edo Oil Palm Corridor)' },
  },
  north_east: {
    coops: [
      'Gombe Dryland Pulse Association',
      'Wukari Yam & Grains Union',
      'Mambilla Highland Tea & Potato Co-op',
      'Biu Plateau Sorghum Alliance',
    ],
    crops: [
      { name: 'Cowpea / Beans', variety: 'Sampea 11' },
      { name: 'Sesame', variety: 'Ex-Sudan White Seed' },
      { name: 'Sorghum', variety: 'Short Kaura' },
      { name: 'Irish Potato', variety: 'Nicola (Highland Mambilla)' },
    ],
    defaultGps: { lat: 10.2897, lon: 11.1673, label: '10.2897° N, 11.1673° E (Gombe Commodity Corridor)' },
  },
};
