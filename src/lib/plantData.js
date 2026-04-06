// Fallback plant data derived from the Unity Plant Sale mockup.
// Used when Supabase is unavailable or for local development.

function parseName(n) {
  const common_name = n.split('(')[0].trim();

  // Collect all parenthesised groups, ignoring bare "(BEE)" markers.
  // Handles nested parens like "(Agastache foeniculum (BEE))" by grabbing
  // the outermost balanced group.
  let botanical_name = '';
  let depth = 0;
  let start = -1;
  for (let i = 0; i < n.length; i++) {
    if (n[i] === '(') {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (n[i] === ')') {
      depth--;
      if (depth === 0 && start !== -1) {
        const inner = n.slice(start, i).trim();
        // Skip standalone BEE markers at the top level
        if (!/^BEE$/i.test(inner)) {
          // Strip any trailing " - BEE" or " (BEE)" from the captured text
          botanical_name = inner
            .replace(/\s*\(BEE\)\s*$/i, '')
            .replace(/\s*-\s*BEE\s*$/i, '')
            .trim();
          break;
        }
        start = -1;
      }
    }
  }

  return { common_name, botanical_name };
}

function transform(plant) {
  const { common_name, botanical_name } = parseName(plant.n);
  return {
    name: plant.n,
    common_name,
    botanical_name,
    category: plant.cat,
    price: plant.p,
    is_jumbo: plant.j,
    is_pollinator: plant.n.includes('BEE'),
    height: plant.h,
    color: plant.c,
    bloom_months: plant.b,
    sun: plant.u,
    soil: plant.s,
    image_filename: null,
    image_url: null,
    stock_quantity: 100,
    is_active: true,
  };
}

const RAW = [
  {"n":"American Dwarf Cranberry Bush (Virburnum trilobum - BEE)","s":"W to N to D","u":"P to S","h":"8-12'","c":"Red Fall Color","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Anise Hyssop (Agastache foeniculum (BEE))","s":"N","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Anise Hyssop JUMBO (Agastache foeniculum) (BEE)","s":"N","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},
  {"n":"Aniseroot (Osmorhiza longistylis)","s":"","u":"","h":"","c":"","b":"","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Aromatic Aster (Aster oblongifolius)","s":"D","u":"P","h":"1-2'","c":"Violet","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Bebb's Oval Sedge (Carex bebbii)","s":"W to N","u":"P","h":"2-3'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Bellwort (Uvularia grandiflora)","s":"W to N to D","u":"S","h":"12\"","c":"Yellow","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Big Bluestem (Andropogon gerardii)","s":"W to N to D","u":"P, S","h":"3-8'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Big-leaved Aster (Aster macrophyllus)","s":"N to D","u":"P, S","h":"6-12\"","c":"White","b":"ASO","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Bishop's Cap (Mitella diphylla)","s":"N","u":"S, W","h":"6-16\"","c":"White","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Black Chokeberry (Aronia melanocarpa (BEE))","s":"W to N to D","u":"P to S","h":"3-6'","c":"Red Fall Color","b":"Purple","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Black Cohosh Jumbo (Cimifuga racemosa)","s":"W to N","u":"S, W","h":"5'","c":"White","b":"MJJAS","cat":"Jumbo Shade Perennials","p":7.0,"j":true},
  {"n":"Black-eyed Susan (Rudbeckia hirta)","s":"N to D","u":"P, S","h":"1-3'","c":"Yellow","b":"JJASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Blanket Flower (Gaillardia aristata)","s":"N to D","u":"P","h":"25\"","c":"Yellow w/red eye","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Blue Cohosh Jumbo (Caulophyllum thalictroides)","s":"W to N","u":"S, W","h":"2'","c":"Green","b":"AM","cat":"Jumbo Shade Perennials","p":7.0,"j":true},
  {"n":"Blue Grama (Bouteloua gracilis)","s":"N to D","u":"P, S","h":"1-2'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Blue Joint Grass (Calamagrostis canadensis)","s":"W to N","u":"P, S","h":"3-6'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Blue Vervain (Verbena hastata)","s":"W to N","u":"P, S","h":"2-6'","c":"Blue","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Blue Wild Indigo (Baptisia australis (BEE))","s":"N","u":"P, S","h":"2-4'","c":"Blue","b":"MJJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Boneset (Eupatorium perfoliatum (BEE))","s":"W to N","u":"P, S","h":"2-4'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Bottlebrush Grass (Hystrix patula)","s":"N","u":"S, W","h":"3'","c":"","b":"","cat":"Shade Native Grasses, Sedges and Rushes","p":2.25,"j":false},
  {"n":"Bradbury's Monarda (Monarda bradburiana)","s":"N to D","u":"S, W","h":"2'","c":"Lavender","b":"JJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Brown Fox Sedge (Carex vulpinoidea)","s":"W to N","u":"P, S","h":"1-3'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Brown-eyed Susan (Rudbeckia triloba)","s":"N","u":"P, S","h":"2-4'","c":"Yellow","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Bush's Coneflower (Echinacea paradoxa (BEE))","s":"N to D","u":"P, S","h":"2-4'","c":"Yellow","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Butterfly Weed (Asclepias tuberosa (BEE))","s":"N to D","u":"P, S","h":"2-3'","c":"Orange","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Butterfly Weed Jumbo (Asclepias tuberosa)","s":"N to D","u":"P, S","h":"2-3'","c":"Orange","b":"JJA","cat":"Jumbo Sun Perennials","p":7.0,"j":true},
  {"n":"Button Blazing Star (Liatris aspera (BEE))","s":"N to D","u":"P, S","h":"3'","c":"Purple","b":"JASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Button Bush (Cephalanthus occidentalis (BEE))","s":"W","u":"P to S","h":"Up to 15'","c":"","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Calico Aster (Aster lateriflorus)","s":"N","u":"P, S, W","h":"1-3'","c":"White to Pink","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Canada Wild Rye (Elymus canadensis)","s":"N to D","u":"P, S","h":"3-6'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Canadian Anemone (Anemone canadensis)","s":"W to D","u":"P, S","h":"12\"","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Cardinal Flower (Lobelia cardinalis)","s":"W to N","u":"P, S","h":"2-5'","c":"Red","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Cardinal Flower Jumbo (Lobelia cardinalis)","s":"W to N","u":"P, S","h":"2-5'","c":"Red","b":"JAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},
  {"n":"Celadine Poppy (Stylophorum diphyllum)","s":"W to N to D","u":"S, W","h":"1'","c":"Yellow","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Columbine (Aquilegia canadensis)","s":"N to D","u":"P, S, W","h":"1-3'","c":"Red & Yellow","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Columbine Jumbo (Aquilegia canadensis)","s":"N to D","u":"P, S, W","h":"1-3'","c":"Red, Yellow","b":"AMJ","cat":"Jumbo Shade Perennials","p":7.0,"j":true},
  {"n":"Common Arrowhead (Sagittaria latifolia)","s":"W","u":"P, S","h":"2-4'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Common Ironweed (Vernonia fasciculata)","s":"W to N","u":"P, S","h":"4-6'","c":"Purple","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Common Milkweed (Asclepias syriaca (BEE))","s":"N to D","u":"P, S","h":"3'","c":"Pink","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Compass Plant (Silphium laciniatum)","s":"N to D","u":"P, S","h":"3-10'","c":"Yellow","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Culver's Root (Veronicastrum virginicum (BEE))","s":"N","u":"P, S","h":"3-6'","c":"White","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Cup Plant (Silphium perfoliatum)","s":"W to N","u":"P, S","h":"3-8'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Dense Blazing Star (Liatris spicata)","s":"W to N","u":"P, S","h":"3-4'","c":"Purple","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Dutchman's Breeches (Dicentra cucullaria)","s":"N","u":"S, W","h":"8\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Eastern Prickly Pear (Opuntia humifusa)","s":"D","u":"P, S","h":"4-6\"","c":"Yellow","b":"JJ","cat":"Sunny Native","p":3.0,"j":false},
  {"n":"False Solomons Seal (Smilacina racemosa)","s":"W to N","u":"S, W","h":"1-3'","c":"White","b":"MJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"False Sunflower (Heliopsis helianthoides)","s":"N to D","u":"P, S","h":"3-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Foxglove Beardtongue (Penstemon digitalis (BEE))","s":"N to D","u":"P, S","h":"3-5'","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Golden Alexander (Zizia aurea)","s":"W to N","u":"P, S","h":"1-3'","c":"Yellow","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Golden Ragwort (Senecio aureus)","s":"W to N","u":"S, W","h":"1-2'","c":"Yellow","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Gray Dogwood (Cornus racemosa (BEE))","s":"W to N to D","u":"P to S","h":"8-15'","c":"Red Fall Color","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Gray Headed Coneflower (Ratibida pinnata)","s":"N to D","u":"P, S","h":"3-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Great Blue Lobelia (Lobelia siphilitica)","s":"W to N","u":"P, S","h":"1-3'","c":"Blue","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Hepatica (Hepatica acutiloba)","s":"N","u":"S, W","h":"6\"","c":"White & Pale Pink","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Indian Grass (Sorghastrum nutans)","s":"N to D","u":"P","h":"3-7'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Interrupted Fern (Osmunda claytoniana)","s":"W to N","u":"S, W","h":"2-4'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},
  {"n":"Jack in the Pulpit (Arisaema triphyllum)","s":"W to N","u":"S, W","h":"1-2'","c":"Green","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Jacob's Ladder (Polemonium reptans)","s":"W to N","u":"S, W","h":"1'","c":"Blue","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Joe Pye Weed (Eupatorium maculatum (BEE))","s":"W to N","u":"P, S","h":"4-6'","c":"Pink","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Lady Fern (Athyrium filix-femina)","s":"W to N","u":"S, W","h":"2-3'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},
  {"n":"Lady Fern Jumbo (Athyrium filix-femina)","s":"W to N","u":"S, W","h":"2-3'","c":"","b":"","cat":"Jumbo Native Ferns","p":7.0,"j":true},
  {"n":"Large Flowered Trillium (Trillium grandiflorum)","s":"N","u":"S, W","h":"12-18\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Leadplant (Amorpha canescens (BEE))","s":"N to D","u":"P","h":"2-3'","c":"Purple","b":"JJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Little Bluestem (Schizachyrium scoparium)","s":"N to D","u":"P","h":"2-4'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Maidenhair Fern (Adiantum pedatum)","s":"W to N","u":"S, W","h":"1-2'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},
  {"n":"Maidenhair Fern Jumbo (Adiantum pedatum)","s":"W to N","u":"S, W","h":"1-2'","c":"","b":"","cat":"Jumbo Native Ferns","p":7.0,"j":true},
  {"n":"Marsh Marigold (Caltha palustris)","s":"W","u":"P, S","h":"1-2'","c":"Yellow","b":"AM","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Marsh Milkweed (Asclepias incarnata (BEE))","s":"W to N","u":"P, S","h":"2-5'","c":"Pink","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Mayapple (Podophyllum peltatum)","s":"W to N","u":"S, W","h":"12-18\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Meadow Blazing Star (Liatris ligulistylis (BEE))","s":"W to N","u":"P","h":"3-5'","c":"Purple","b":"AS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Michigan Lily (Lilium michiganense)","s":"W to N","u":"P, S","h":"3-5'","c":"Orange","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Mountain Mint (Pycnanthemum virginianum (BEE))","s":"W to N","u":"P, S","h":"2-3'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Nannyberry (Viburnum lentago)","s":"W to N to D","u":"P to S","h":"10-18'","c":"OrangeRed Fall Color","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"New England Aster (Aster novae-angliae)","s":"W to N","u":"P, S","h":"3-6'","c":"Violet","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Ninebark (Physocarpus opulifolius (BEE))","s":"W to N to D","u":"P to S","h":"5-10'","c":"","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Nodding Wild Onion (Allium cernuum)","s":"N to D","u":"P, S","h":"1-2'","c":"Pink","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Ostrich Fern (Matteuccia struthiopteris)","s":"W to N","u":"S, W","h":"3-5'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},
  {"n":"Ostrich Fern Jumbo (Matteuccia struthiopteris)","s":"W to N","u":"S, W","h":"3-5'","c":"","b":"","cat":"Jumbo Native Ferns","p":7.0,"j":true},
  {"n":"Pale Purple Coneflower (Echinacea pallida (BEE))","s":"N to D","u":"P","h":"2-4'","c":"Pink","b":"JJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Pasque Flower (Anemone patens)","s":"N to D","u":"P","h":"6-10\"","c":"Lavender","b":"AM","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Prairie Dropseed (Sporobolus heterolepis)","s":"N to D","u":"P","h":"2-3'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Prairie Phlox (Phlox pilosa)","s":"N to D","u":"P, S","h":"1-2'","c":"Pink","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Prairie Smoke (Geum triflorum)","s":"N to D","u":"P, S","h":"6-12\"","c":"Pink","b":"AM","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Purple Coneflower (Echinacea purpurea (BEE))","s":"N to D","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Purple Coneflower Jumbo (Echinacea purpurea)","s":"N to D","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},
  {"n":"Purple Prairie Clover (Dalea purpurea (BEE))","s":"N to D","u":"P","h":"1-3'","c":"Purple","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Pussy Willow (Salix discolor)","s":"W to N","u":"P to S","h":"15'","c":"","b":"","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Rattlesnake Master (Eryngium yuccifolium)","s":"N to D","u":"P","h":"3-5'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Red Baneberry (Actaea rubra)","s":"W to N","u":"S, W","h":"1-2'","c":"White","b":"MJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Red Osier Dogwood (Cornus sericea)","s":"W to N","u":"P to S","h":"6-9'","c":"Vivid Red Color in Winter","b":"White flowers","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Royal Fern (Osmunda regalis)","s":"W","u":"P, S","h":"2-5'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},
  {"n":"Sensitive Fern (Onoclea sensibilis)","s":"W to N","u":"P, S","h":"2-4'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},
  {"n":"Shooting Star (Dodecatheon meadia)","s":"N","u":"P, S","h":"10-20\"","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Showy Goldenrod (Solidago speciosa)","s":"N to D","u":"P","h":"2-3'","c":"Yellow","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Solomon's Seal (Polygonatum biflorum)","s":"N","u":"S, W","h":"1-3'","c":"White","b":"MJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Solomon's Seal Jumbo (Polygonatum biflorum)","s":"N","u":"S, W","h":"1-3'","c":"White","b":"MJ","cat":"Jumbo Shade Perennials","p":7.0,"j":true},
  {"n":"Spicebush (Lindera benzoin)","s":"W to N","u":"S, W","h":"6-12'","c":"Yellow","b":"","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Swamp Milkweed (Asclepias incarnata)","s":"W to N","u":"P, S","h":"2-5'","c":"Pink","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Swamp Milkweed Jumbo (Asclepias incarnata)","s":"W to N","u":"P, S","h":"2-5'","c":"Pink","b":"JAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},
  {"n":"Switchgrass (Panicum virgatum)","s":"W to N to D","u":"P, S","h":"3-7'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},
  {"n":"Turtlehead (Chelone glabra)","s":"W to N","u":"P, S","h":"2-3'","c":"Cream","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Twinleaf (Jeffersonia diphylla)","s":"N","u":"S, W","h":"12\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Virginia Bluebells (Mertensia virginica)","s":"W to N","u":"S, W","h":"1-2'","c":"Blue","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Virginia Bluebells Jumbo (Mertensia virginica)","s":"W to N","u":"S, W","h":"1-2'","c":"Blue","b":"AM","cat":"Jumbo Shade Perennials","p":7.0,"j":true},
  {"n":"White Wild Indigo (Baptisia alba (BEE))","s":"N to D","u":"P","h":"3-5'","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Wild Bergamot (Monarda fistulosa (BEE))","s":"N to D","u":"P, S","h":"2-4'","c":"Lavender","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Wild Geranium (Geranium maculatum)","s":"N","u":"S, W","h":"1-2'","c":"Pink","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Wild Geranium Jumbo (Geranium maculatum)","s":"N","u":"S, W","h":"1-2'","c":"Pink","b":"AMJ","cat":"Jumbo Shade Perennials","p":7.0,"j":true},
  {"n":"Wild Ginger (Asarum canadense)","s":"N","u":"S, W","h":"6\"","c":"Dark Red","b":"AM","cat":"Shade Native","p":2.25,"j":false},
  {"n":"Wild Hyacinth (Camassia scilloides)","s":"W to N","u":"P, S","h":"1-2'","c":"Light Blue","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Wild Senna (Cassia hebecarpa (BEE))","s":"W to N","u":"P, S","h":"3-6'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Wild Strawberry (Fragaria virginiana)","s":"N to D","u":"P, S","h":"4-8\"","c":"White","b":"AMJ","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Winterberry Holly (Ilex verticillata)","s":"W to N","u":"P to S","h":"6-10'","c":"Red","b":"","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Witch Hazel (Hamamelis virginiana)","s":"W to N to D","u":"P to S","h":"15-20'","c":"Yellow","b":"SO","cat":"Native Woody Shrubs","p":8.0,"j":false},
  {"n":"Woodland Sunflower (Helianthus divaricatus)","s":"N to D","u":"P, S","h":"2-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Yellow Coneflower (Ratibida pinnata)","s":"N to D","u":"P, S","h":"3-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},
  {"n":"Zigzag Goldenrod (Solidago flexicaulis)","s":"N","u":"S, W","h":"1-3'","c":"Yellow","b":"ASO","cat":"Shade Native","p":2.25,"j":false},
];

export const PLANTS_FALLBACK = RAW.map(transform);
