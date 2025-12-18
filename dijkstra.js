function findShortestPath(graph, startNode, endNode) {
  let distances = {};
  let prev = {};
  let pq = new Set(graph.nodes);

  graph.nodes.forEach((node) => {
    distances[node] = Infinity;
    prev[node] = null;
  });
  distances[startNode] = 0;

  while (pq.size > 0) {
    let currNode = Array.from(pq).reduce((minNode, node) =>
      distances[node] < distances[minNode] ? node : minNode
    );

    if (distances[currNode] === Infinity || currNode === endNode) break;
    pq.delete(currNode);

    if (graph.edges[currNode]) {
      graph.edges[currNode].forEach((neighbor) => {
        let alt = distances[currNode] + neighbor.weight;
        if (alt < distances[neighbor.node]) {
          distances[neighbor.node] = alt;
          prev[neighbor.node] = currNode;
        }
      });
    }
  }

  let path = [];
  let u = endNode;
  while (u) {
    path.unshift(u);
    u = prev[u];
  }
  return path[0] === startNode ? path : [];
}
