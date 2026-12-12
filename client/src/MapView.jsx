
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

function MapView() {
  const hyderabad = [17.385, 78.4867];

  return (
    <MapContainer
      center={hyderabad}
      zoom={12}
      scrollWheelZoom={true}
      className="map-container"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <Marker position={hyderabad}>
        <Popup>
          FindRideFaster — Hyderabad pickup area
        </Popup>
      </Marker>
    </MapContainer>
  );
}

export default MapView;
