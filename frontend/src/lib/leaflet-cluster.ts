// Import order matters: ./leaflet assigns window.L, then the UMD plugin registers on it.
import L from "./leaflet";
import "leaflet.markercluster";

export default L;
