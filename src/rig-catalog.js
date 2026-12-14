// Distances are metres from the chassis centre to a contact patch. Keep
// the Wrangler's axles, tire animation and terrain samples in agreement.
export const wrangler = {
  id: 'wrangler',
  name: 'Jeep Wrangler JL',
  level: 1,
  cost: 0,
  perk: 'Open top · 40″ mud tires · +18% torque in 4‑LO.',
  gripBonus: 0.11,
  crawl: { halfTrack: 0.96, halfWheelbase: 1.51, clearance: 0.46, lowTorque: 1.18 },
}

export const rigCatalog = [
  {
    id: 'sprinter',
    name: 'Baja Sprinter 4×4',
    level: 1,
    cost: 0,
    perk: 'Balanced coastal cruiser & mobile surf camp.',
    gripBonus: 0,
  },
  wrangler,
  {
    id: 'tacoma',
    name: 'Sierra Tacoma Overland',
    level: 2,
    cost: 2,
    perk: 'Wedge rooftop tent & snorkel · Extra dirt grip.',
    gripBonus: 0.09,
  },
  {
    id: 'bronco',
    name: '’76 Baja Bronco 4×4',
    level: 3,
    cost: 4,
    perk: 'Vintage desert runner · Rally lights & the most grip on sand.',
    gripBonus: 0.14,
  },
]

export const starterRigs = rigCatalog.filter((rig) => !rig.cost).map((rig) => rig.id)
const byId = new Map(rigCatalog.map((rig) => [rig.id, rig]))
export const rigSpec = (id) => byId.get(id) ?? rigCatalog[0]
