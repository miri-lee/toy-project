// Minimal declarations for the parts of the Kakao Maps JavaScript SDK this app uses.
// Reference: https://apis.map.kakao.com/web/documentation/

declare namespace kakao.maps {
  function load(callback: () => void): void;

  class LatLng {
    constructor(lat: number, lng: number);
    getLat(): number;
    getLng(): number;
  }

  class LatLngBounds {
    constructor();
    extend(latlng: LatLng): void;
  }

  class Map {
    constructor(container: HTMLElement, options: { center: LatLng; level: number });
    setBounds(bounds: LatLngBounds, paddingTop?: number, paddingRight?: number, paddingBottom?: number, paddingLeft?: number): void;
    relayout(): void;
  }

  type PolylineOptions = {
    map?: Map | null;
    path?: LatLng[];
    strokeWeight?: number;
    strokeColor?: string;
    strokeOpacity?: number;
    strokeStyle?: "solid" | "shortdash" | "shortdot" | "shortdashdot" | "dot" | "dash" | "longdash";
    zIndex?: number;
  };

  class Polyline {
    constructor(options: PolylineOptions);
    setMap(map: Map | null): void;
    setOptions(options: PolylineOptions): void;
    setZIndex(zIndex: number): void;
  }

  class CustomOverlay {
    constructor(options: { map?: Map | null; position: LatLng; content: HTMLElement | string; yAnchor?: number; xAnchor?: number; zIndex?: number });
    setMap(map: Map | null): void;
    setPosition(position: LatLng): void;
  }

  type MouseEvent = { latLng: LatLng };

  namespace event {
    function addListener(target: Map | Polyline, type: "click", handler: (event: MouseEvent) => void): void;
    function removeListener(target: Map | Polyline, type: "click", handler: (event: MouseEvent) => void): void;
  }
}

interface Window {
  kakao?: typeof kakao;
}
