// The Blender models, inlined into the bundle by esbuild's binary loader so
// the page works offline and from file:// with no extra requests.
import table from "../assets/models/table.glb";
import tray from "../assets/models/tray.glb";
import tank from "../assets/models/tank.glb";
import divider from "../assets/models/divider.glb";
import leak from "../assets/models/leak.glb";
import neck from "../assets/models/neck.glb";
import lid from "../assets/models/lid.glb";
import jug from "../assets/models/jug.glb";
import diver from "../assets/models/diver.glb";
import jetpack from "../assets/models/jetpack.glb";
import boatIndividuals from "../assets/models/boat_individuals.glb";
import boatFamilies from "../assets/models/boat_families.glb";
import boatTeams from "../assets/models/boat_teams.glb";
import boatCommunities from "../assets/models/boat_communities.glb";
import boatServices from "../assets/models/boat_services.glb";

export const MODELS = {
  table, tray, tank, divider, leak, neck, lid, jug, diver, jetpack,
  boat_individuals: boatIndividuals, boat_families: boatFamilies, boat_teams: boatTeams,
  boat_communities: boatCommunities, boat_services: boatServices,
};
