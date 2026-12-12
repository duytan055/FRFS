export interface PickedLocationDraft {
  address: string;
  latitude: number;
  longitude: number;
}

let currentDraft: PickedLocationDraft | null = null;

export function setPickedLocationDraft(draft: PickedLocationDraft | null) {
  currentDraft = draft;
}

export function consumePickedLocationDraft(): PickedLocationDraft | null {
  const temp = currentDraft;
  currentDraft = null;
  return temp;
}
