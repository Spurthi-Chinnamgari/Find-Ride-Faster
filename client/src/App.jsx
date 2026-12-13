import MapView from "./MapView";
import "./App.css";

function App() {
  return (
    <div className="app">
      <header className="navbar">
        <div className="logo">
          <span className="logo-icon">F</span>
          <span>FindRideFaster</span>
        </div>

        <nav>
          <a href="#home">Home</a>
          <a href="#how-it-works">How it works</a>
          <a href="#performance">Performance</a>
        </nav>
      </header>

      
      <main className="hero hero-layout" id="home">
        <div className="hero-content">
          <p className="eyebrow">SMART SPATIAL SEARCH · HYDERABAD</p>

          <h1>
            Find your nearest
            <span> ride, faster.</span>
          </h1>
<center>
          <p className="description">
            Explore how H3 spatial indexing helps find the nearest
            available drivers around your pickup location.
            Compare it with traditional brute-force search.
          </p>
</center>

          <button
            className="primary-button"
            onClick={() => {
              document.getElementById("map-section")?.scrollIntoView({
                behavior: "smooth",
              });
            }}
          >
            Explore the map
          </button>
        </div>

      <center>
          <p className="description">
            Choose a pickup location on the Hyderabad map, set K (number of nearest drivers to find), and click "Find Nearby Drivers" to see the results.
          </p>
</center>
        <div className="map-placeholder">
          <MapView />
        </div>
      </main>

    </div>
  );
}

export default App;
