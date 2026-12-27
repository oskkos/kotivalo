// The open demo's two people (openspec: public-demo).

export const DEMO_ROLES = ['annika', 'oskari'] as const

export type DemoRole = (typeof DEMO_ROLES)[number]
