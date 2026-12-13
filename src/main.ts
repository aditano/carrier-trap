import { Game } from "./game";

const canvas = document.getElementById("view");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Missing canvas");
}

const game = new Game(canvas);
game.start();
