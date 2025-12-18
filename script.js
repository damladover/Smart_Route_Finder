// Haritayı Muğla'ya odakla
const map = L.map("map").setView([37.2153, 28.3636], 14);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

let graph = null;
let routeLine = null;
let startMarker = null;
let endMarker = null;
let startPoint = null;
let endPoint = null;

// Bilgi yazan alan
const infoDiv = document.getElementById("info");
const resetBtn = document.getElementById("resetBtn");

// graph-data.json dosyasını yükle
fetch("graph-data.json")
  .then((res) => res.json())
  .then((data) => {
    graph = data;
    drawGraphOnMap(graph);
  })
  .catch((err) => {
    console.error("Graph verisi yüklenemedi:", err);
    infoDiv.innerText = "Graph verisi yüklenemedi. Konsolu kontrol edin.";
  });

// Graph'taki düğüm ve kenarları haritaya çiz
function drawGraphOnMap(graph) {
  // Kenarlar (yollar)
  for (const fromNode in graph.edges) {
    const fromCoord = graph.coordinates[fromNode];
    graph.edges[fromNode].forEach((edge) => {
      const toCoord = graph.coordinates[edge.node];
      L.polyline([fromCoord, toCoord], { weight: 2, opacity: 0.4 }).addTo(map);
    });
  }

  // Düğümler (kavşaklar)
  graph.nodes.forEach((nodeId) => {
    const coord = graph.coordinates[nodeId];
    L.circleMarker(coord, { radius: 4 })
      .addTo(map)
      .bindTooltip(nodeId, { permanent: true, direction: "right" });
  });
}

// Haritaya tıklama olayı: başlangıç ve bitiş seç
map.on("click", (e) => {
  const { lat, lng } = e.latlng;

  if (!startPoint) {
    // İlk tıklama: başlangıç
    startPoint = { lat, lng };
    if (startMarker) map.removeLayer(startMarker);
    startMarker = L.marker([lat, lng])
      .addTo(map)
      .bindPopup("Başlangıç")
      .openPopup();
    infoDiv.innerText =
      "Başlangıç noktası seçildi. Şimdi bitiş noktası için haritaya tıkla.";
  } else if (!endPoint) {
    // İkinci tıklama: bitiş
    endPoint = { lat, lng };
    if (endMarker) map.removeLayer(endMarker);
    endMarker = L.marker([lat, lng]).addTo(map).bindPopup("Bitiş").openPopup();

    infoDiv.innerText = "Bitiş noktası seçildi. En kısa rota hesaplanıyor...";
    computeRoute(startPoint, endPoint);
  } else {
    // Üçüncü tıklamada her şeyi sıfırla, yeni başlangıç al
    resetSelection();
    startPoint = { lat, lng };
    startMarker = L.marker([lat, lng])
      .addTo(map)
      .bindPopup("Başlangıç")
      .openPopup();
    infoDiv.innerText =
      "Başlangıç noktası seçildi. Şimdi bitiş noktası için haritaya tıkla.";
  }
});

// Reset butonu
resetBtn.addEventListener("click", () => {
  resetSelection();
  infoDiv.innerText =
    "Başlangıç ve bitiş noktalarını seçmek için haritaya tıkla.";
});

function resetSelection() {
  startPoint = null;
  endPoint = null;

  if (startMarker) {
    map.removeLayer(startMarker);
    startMarker = null;
  }
  if (endMarker) {
    map.removeLayer(endMarker);
    endMarker = null;
  }
  if (routeLine) {
    map.removeLayer(routeLine);
    routeLine = null;
  }
}

// Verilen lat/lng noktasına en yakın graf düğümünü bul
function findNearestNode(lat, lng) {
  let nearestNode = null;
  let minDist = Infinity;

  for (const nodeId of graph.nodes) {
    const [nLat, nLng] = graph.coordinates[nodeId];
    const dist = map.distance([lat, lng], [nLat, nLng]); // metre cinsinden

    if (dist < minDist) {
      minDist = dist;
      nearestNode = nodeId;
    }
  }

  return nearestNode;
}

// Dijkstra algoritması
function dijkstra(graph, startNode, endNode) {
  const dist = {};
  const prev = {};
  const visited = new Set();

  graph.nodes.forEach((n) => {
    dist[n] = Infinity;
    prev[n] = null;
  });
  dist[startNode] = 0;

  while (visited.size < graph.nodes.length) {
    // Henüz ziyaret edilmemiş, en küçük mesafeli düğümü bul
    let u = null;
    let min = Infinity;

    for (const n of graph.nodes) {
      if (!visited.has(n) && dist[n] < min) {
        min = dist[n];
        u = n;
      }
    }

    if (u === null) break;
    if (u === endNode) break;

    visited.add(u);

    const neighbors = graph.edges[u] || [];
    neighbors.forEach((edge) => {
      const v = edge.node;
      const w = edge.weight;

      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    });
  }

  // Güzergahı geri takip ederek çıkart
  const path = [];
  let cur = endNode;

  if (!isFinite(dist[endNode])) {
    return { distance: Infinity, path: [] };
  }

  while (cur) {
    path.unshift(cur);
    cur = prev[cur];
  }

  return { distance: dist[endNode], path };
}

// İki nokta arasındaki en kısa rotayı hesapla ve çiz
function computeRoute(startPoint, endPoint) {
  if (!graph) {
    infoDiv.innerText = "Graph verisi henüz yüklenmedi.";
    return;
  }

  const startNode = findNearestNode(startPoint.lat, startPoint.lng);
  const endNode = findNearestNode(endPoint.lat, endPoint.lng);

  if (!startNode || !endNode) {
    infoDiv.innerText = "En yakın düğüm bulunamadı.";
    return;
  }

  const result = dijkstra(graph, startNode, endNode);

  if (!result.path.length || !isFinite(result.distance)) {
    infoDiv.innerText =
      "Bu iki nokta arasında bir yol bulunamadı (graf bağlantılı olmayabilir).";
    return;
  }

  // Node'ları koordinat listesine çevir
  const latlngs = result.path.map((nodeId) => graph.coordinates[nodeId]);

  if (routeLine) {
    map.removeLayer(routeLine);
  }

  routeLine = L.polyline(latlngs, { weight: 5 }).addTo(map);
  map.fitBounds(routeLine.getBounds());

  const distanceKm = result.distance; // Dijkstra sonucu (km cinsinden)
  const distanceM = distanceKm * 1000; // metreye çevir

  infoDiv.innerHTML =
    `<strong>En kısa mesafe:</strong> ${distanceKm.toFixed(3)} km (${Math.round(
      distanceM
    )} m)<br>` +
    `<strong>İzlenen yol (düğümler):</strong> ${result.path.join(" → ")}`;
}
