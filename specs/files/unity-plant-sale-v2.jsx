import { useState, useMemo } from "react";

const PLANTS=[{"n":"American Dwarf Cranberry Bush (Virburnum trilobum - BEE)","s":"W to N to D","u":"P to S","h":"8-12'","c":"Red Fall Color","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Anise Hyssop (Agastache foeniculum (BEE))","s":"N","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Anise Hyssop JUMBO (Agastache foeniculum) (BEE)","s":"N","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},{"n":"Aniseroot (Osmorhiza longistylis)","s":"","u":"","h":"","c":"","b":"","cat":"Shade Native","p":2.25,"j":false},{"n":"Aromatic Aster (Aster oblongifolius)","s":"D","u":"P","h":"1-2'","c":"Violet","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Bebb's Oval Sedge (Carex bebbii)","s":"W to N","u":"P","h":"2-3'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Bellwort (Uvularia grandiflora)","s":"W to N to D","u":"S","h":"12\"","c":"Yellow","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Big Bluestem (Andropogon gerardii)","s":"W to N to D","u":"P, S","h":"3-8'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Big-leaved Aster (Aster macrophyllus)","s":"N to D","u":"P, S","h":"6-12\"","c":"White","b":"ASO","cat":"Shade Native","p":2.25,"j":false},{"n":"Bishop's Cap (Mitella diphylla)","s":"N","u":"S, W","h":"6-16\"","c":"White","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Black Chokeberry (Aronia melanocarpa (BEE))","s":"W to N to D","u":"P to S","h":"3-6'","c":"Red Fall Color","b":"Purple","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Black Cohosh Jumbo (Cimifuga racemosa)","s":"W to N","u":"S, W","h":"5'","c":"White","b":"MJJAS","cat":"Jumbo Shade Perennials","p":7.0,"j":true},{"n":"Black-eyed Susan (Rudbeckia hirta)","s":"N to D","u":"P, S","h":"1-3'","c":"Yellow","b":"JJASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Blanket Flower (Gaillardia aristata)","s":"N to D","u":"P","h":"25\"","c":"Yellow w/red eye","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Blue Cohosh Jumbo (Caulophyllum thalictroides)","s":"W to N","u":"S, W","h":"2'","c":"Green","b":"AM","cat":"Jumbo Shade Perennials","p":7.0,"j":true},{"n":"Blue Grama (Bouteloua gracilis)","s":"N to D","u":"P, S","h":"1-2'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Blue Joint Grass (Calamagrostis canadensis)","s":"W to N","u":"P, S","h":"3-6'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Blue Vervain (Verbena hastata)","s":"W to N","u":"P, S","h":"2-6'","c":"Blue","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Blue Wild Indigo (Baptisia australis (BEE))","s":"N","u":"P, S","h":"2-4'","c":"Blue","b":"MJJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Boneset (Eupatorium perfoliatum (BEE))","s":"W to N","u":"P, S","h":"2-4'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Bottlebrush Grass (Hystrix patula)","s":"N","u":"S, W","h":"3'","c":"","b":"","cat":"Shade Native Grasses, Sedges and Rushes","p":2.25,"j":false},{"n":"Bradbury's Monarda (Monarda bradburiana)","s":"N to D","u":"S, W","h":"2'","c":"Lavender","b":"JJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Brown Fox Sedge (Carex vulpinoidea)","s":"W to N","u":"P, S","h":"1-3'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Brown-eyed Susan (Rudbeckia triloba)","s":"N","u":"P, S","h":"2-4'","c":"Yellow","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Bush's Coneflower (Echinacea paradoxa (BEE))","s":"N to D","u":"P, S","h":"2-4'","c":"Yellow","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Butterfly Weed (Asclepias tuberosa (BEE))","s":"N to D","u":"P, S","h":"2-3'","c":"Orange","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Butterfly Weed Jumbo (Asclepias tuberosa)","s":"N to D","u":"P, S","h":"2-3'","c":"Orange","b":"JJA","cat":"Jumbo Sun Perennials","p":7.0,"j":true},{"n":"Button Blazing Star (Liatris aspera (BEE))","s":"N to D","u":"P, S","h":"3'","c":"Purple","b":"JASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Button Bush (Cephalanthus occidentalis (BEE))","s":"W","u":"P to S","h":"Up to 15'","c":"","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Calico Aster (Aster lateriflorus)","s":"N","u":"P, S, W","h":"1-3'","c":"White to Pink","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Canada Wild Rye (Elymus canadensis)","s":"N to D","u":"P, S","h":"3-6'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Canadian Anemone (Anemone canadensis)","s":"W to D","u":"P, S","h":"12\"","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Cardinal Flower (Lobelia cardinalis)","s":"W to N","u":"P, S","h":"2-5'","c":"Red","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Cardinal Flower Jumbo (Lobelia cardinalis)","s":"W to N","u":"P, S","h":"2-5'","c":"Red","b":"JAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},{"n":"Celadine Poppy (Stylophorum diphyllum)","s":"W to N to D","u":"S, W","h":"1'","c":"Yellow","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Columbine (Aquilegia canadensis)","s":"N to D","u":"P, S, W","h":"1-3'","c":"Red & Yellow","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Columbine Jumbo (Aquilegia canadensis)","s":"N to D","u":"P, S, W","h":"1-3'","c":"Red, Yellow","b":"AMJ","cat":"Jumbo Shade Perennials","p":7.0,"j":true},{"n":"Common Arrowhead (Sagittaria latifolia)","s":"W","u":"P, S","h":"2-4'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Common Ironweed (Vernonia fasciculata)","s":"W to N","u":"P, S","h":"4-6'","c":"Purple","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Common Milkweed (Asclepias syriaca (BEE))","s":"N to D","u":"P, S","h":"3'","c":"Pink","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Compass Plant (Silphium laciniatum)","s":"N to D","u":"P, S","h":"3-10'","c":"Yellow","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Culver's Root (Veronicastrum virginicum (BEE))","s":"N","u":"P, S","h":"3-6'","c":"White","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Cup Plant (Silphium perfoliatum)","s":"W to N","u":"P, S","h":"3-8'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Dense Blazing Star (Liatris spicata)","s":"W to N","u":"P, S","h":"3-4'","c":"Purple","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Dutchman's Breeches (Dicentra cucullaria)","s":"N","u":"S, W","h":"8\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Eastern Prickly Pear (Opuntia humifusa)","s":"D","u":"P, S","h":"4-6\"","c":"Yellow","b":"JJ","cat":"Sunny Native","p":3.0,"j":false},{"n":"False Solomons Seal (Smilacina racemosa)","s":"W to N","u":"S, W","h":"1-3'","c":"White","b":"MJ","cat":"Shade Native","p":2.25,"j":false},{"n":"False Sunflower (Heliopsis helianthoides)","s":"N to D","u":"P, S","h":"3-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Foxglove Beardtongue (Penstemon digitalis (BEE))","s":"N to D","u":"P, S","h":"3-5'","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Golden Alexander (Zizia aurea)","s":"W to N","u":"P, S","h":"1-3'","c":"Yellow","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Golden Ragwort (Senecio aureus)","s":"W to N","u":"S, W","h":"1-2'","c":"Yellow","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Gray Dogwood (Cornus racemosa (BEE))","s":"W to N to D","u":"P to S","h":"8-15'","c":"Red Fall Color","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Gray Headed Coneflower (Ratibida pinnata)","s":"N to D","u":"P, S","h":"3-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Great Blue Lobelia (Lobelia siphilitica)","s":"W to N","u":"P, S","h":"1-3'","c":"Blue","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Hepatica (Hepatica acutiloba)","s":"N","u":"S, W","h":"6\"","c":"White & Pale Pink","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Indian Grass (Sorghastrum nutans)","s":"N to D","u":"P","h":"3-7'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Interrupted Fern (Osmunda claytoniana)","s":"W to N","u":"S, W","h":"2-4'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},{"n":"Jack in the Pulpit (Arisaema triphyllum)","s":"W to N","u":"S, W","h":"1-2'","c":"Green","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Jacob's Ladder (Polemonium reptans)","s":"W to N","u":"S, W","h":"1'","c":"Blue","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Joe Pye Weed (Eupatorium maculatum (BEE))","s":"W to N","u":"P, S","h":"4-6'","c":"Pink","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Lady Fern (Athyrium filix-femina)","s":"W to N","u":"S, W","h":"2-3'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},{"n":"Lady Fern Jumbo (Athyrium filix-femina)","s":"W to N","u":"S, W","h":"2-3'","c":"","b":"","cat":"Jumbo Native Ferns","p":7.0,"j":true},{"n":"Large Flowered Trillium (Trillium grandiflorum)","s":"N","u":"S, W","h":"12-18\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Leadplant (Amorpha canescens (BEE))","s":"N to D","u":"P","h":"2-3'","c":"Purple","b":"JJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Little Bluestem (Schizachyrium scoparium)","s":"N to D","u":"P","h":"2-4'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Maidenhair Fern (Adiantum pedatum)","s":"W to N","u":"S, W","h":"1-2'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},{"n":"Maidenhair Fern Jumbo (Adiantum pedatum)","s":"W to N","u":"S, W","h":"1-2'","c":"","b":"","cat":"Jumbo Native Ferns","p":7.0,"j":true},{"n":"Marsh Marigold (Caltha palustris)","s":"W","u":"P, S","h":"1-2'","c":"Yellow","b":"AM","cat":"Sunny Native","p":2.25,"j":false},{"n":"Marsh Milkweed (Asclepias incarnata (BEE))","s":"W to N","u":"P, S","h":"2-5'","c":"Pink","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Mayapple (Podophyllum peltatum)","s":"W to N","u":"S, W","h":"12-18\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Meadow Blazing Star (Liatris ligulistylis (BEE))","s":"W to N","u":"P","h":"3-5'","c":"Purple","b":"AS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Michigan Lily (Lilium michiganense)","s":"W to N","u":"P, S","h":"3-5'","c":"Orange","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Mountain Mint (Pycnanthemum virginianum (BEE))","s":"W to N","u":"P, S","h":"2-3'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Nannyberry (Viburnum lentago)","s":"W to N to D","u":"P to S","h":"10-18'","c":"OrangeRed Fall Color","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"New England Aster (Aster novae-angliae)","s":"W to N","u":"P, S","h":"3-6'","c":"Violet","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Ninebark (Physocarpus opulifolius (BEE))","s":"W to N to D","u":"P to S","h":"5-10'","c":"","b":"White","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Nodding Wild Onion (Allium cernuum)","s":"N to D","u":"P, S","h":"1-2'","c":"Pink","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Ostrich Fern (Matteuccia struthiopteris)","s":"W to N","u":"S, W","h":"3-5'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},{"n":"Ostrich Fern Jumbo (Matteuccia struthiopteris)","s":"W to N","u":"S, W","h":"3-5'","c":"","b":"","cat":"Jumbo Native Ferns","p":7.0,"j":true},{"n":"Pale Purple Coneflower (Echinacea pallida (BEE))","s":"N to D","u":"P","h":"2-4'","c":"Pink","b":"JJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Pasque Flower (Anemone patens)","s":"N to D","u":"P","h":"6-10\"","c":"Lavender","b":"AM","cat":"Sunny Native","p":2.25,"j":false},{"n":"Prairie Dropseed (Sporobolus heterolepis)","s":"N to D","u":"P","h":"2-3'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Prairie Phlox (Phlox pilosa)","s":"N to D","u":"P, S","h":"1-2'","c":"Pink","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Prairie Smoke (Geum triflorum)","s":"N to D","u":"P, S","h":"6-12\"","c":"Pink","b":"AM","cat":"Sunny Native","p":2.25,"j":false},{"n":"Purple Coneflower (Echinacea purpurea (BEE))","s":"N to D","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Purple Coneflower Jumbo (Echinacea purpurea)","s":"N to D","u":"P, S","h":"2-4'","c":"Purple","b":"JJAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},{"n":"Purple Prairie Clover (Dalea purpurea (BEE))","s":"N to D","u":"P","h":"1-3'","c":"Purple","b":"JJA","cat":"Sunny Native","p":2.25,"j":false},{"n":"Pussy Willow (Salix discolor)","s":"W to N","u":"P to S","h":"15'","c":"","b":"","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Rattlesnake Master (Eryngium yuccifolium)","s":"N to D","u":"P","h":"3-5'","c":"White","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Red Baneberry (Actaea rubra)","s":"W to N","u":"S, W","h":"1-2'","c":"White","b":"MJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Red Osier Dogwood (Cornus sericea)","s":"W to N","u":"P to S","h":"6-9'","c":"Vivid Red Color in Winter","b":"White flowers","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Royal Fern (Osmunda regalis)","s":"W","u":"P, S","h":"2-5'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},{"n":"Sensitive Fern (Onoclea sensibilis)","s":"W to N","u":"P, S","h":"2-4'","c":"","b":"","cat":"Shade Native Ferns","p":2.25,"j":false},{"n":"Shooting Star (Dodecatheon meadia)","s":"N","u":"P, S","h":"10-20\"","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Showy Goldenrod (Solidago speciosa)","s":"N to D","u":"P","h":"2-3'","c":"Yellow","b":"ASO","cat":"Sunny Native","p":2.25,"j":false},{"n":"Solomon's Seal (Polygonatum biflorum)","s":"N","u":"S, W","h":"1-3'","c":"White","b":"MJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Solomon's Seal Jumbo (Polygonatum biflorum)","s":"N","u":"S, W","h":"1-3'","c":"White","b":"MJ","cat":"Jumbo Shade Perennials","p":7.0,"j":true},{"n":"Spicebush (Lindera benzoin)","s":"W to N","u":"S, W","h":"6-12'","c":"Yellow","b":"","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Swamp Milkweed (Asclepias incarnata)","s":"W to N","u":"P, S","h":"2-5'","c":"Pink","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Swamp Milkweed Jumbo (Asclepias incarnata)","s":"W to N","u":"P, S","h":"2-5'","c":"Pink","b":"JAS","cat":"Jumbo Sun Perennials","p":7.0,"j":true},{"n":"Switchgrass (Panicum virgatum)","s":"W to N to D","u":"P, S","h":"3-7'","c":"","b":"","cat":"Sun Native Grasses, Sedges & Rushes","p":2.25,"j":false},{"n":"Turtlehead (Chelone glabra)","s":"W to N","u":"P, S","h":"2-3'","c":"Cream","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Twinleaf (Jeffersonia diphylla)","s":"N","u":"S, W","h":"12\"","c":"White","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Virginia Bluebells (Mertensia virginica)","s":"W to N","u":"S, W","h":"1-2'","c":"Blue","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Virginia Bluebells Jumbo (Mertensia virginica)","s":"W to N","u":"S, W","h":"1-2'","c":"Blue","b":"AM","cat":"Jumbo Shade Perennials","p":7.0,"j":true},{"n":"White Wild Indigo (Baptisia alba (BEE))","s":"N to D","u":"P","h":"3-5'","c":"White","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Wild Bergamot (Monarda fistulosa (BEE))","s":"N to D","u":"P, S","h":"2-4'","c":"Lavender","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Wild Geranium (Geranium maculatum)","s":"N","u":"S, W","h":"1-2'","c":"Pink","b":"AMJ","cat":"Shade Native","p":2.25,"j":false},{"n":"Wild Geranium Jumbo (Geranium maculatum)","s":"N","u":"S, W","h":"1-2'","c":"Pink","b":"AMJ","cat":"Jumbo Shade Perennials","p":7.0,"j":true},{"n":"Wild Ginger (Asarum canadense)","s":"N","u":"S, W","h":"6\"","c":"Dark Red","b":"AM","cat":"Shade Native","p":2.25,"j":false},{"n":"Wild Hyacinth (Camassia scilloides)","s":"W to N","u":"P, S","h":"1-2'","c":"Light Blue","b":"MJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Wild Senna (Cassia hebecarpa (BEE))","s":"W to N","u":"P, S","h":"3-6'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Wild Strawberry (Fragaria virginiana)","s":"N to D","u":"P, S","h":"4-8\"","c":"White","b":"AMJ","cat":"Sunny Native","p":2.25,"j":false},{"n":"Winterberry Holly (Ilex verticillata)","s":"W to N","u":"P to S","h":"6-10'","c":"Red","b":"","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Witch Hazel (Hamamelis virginiana)","s":"W to N to D","u":"P to S","h":"15-20'","c":"Yellow","b":"SO","cat":"Native Woody Shrubs","p":8.0,"j":false},{"n":"Woodland Sunflower (Helianthus divaricatus)","s":"N to D","u":"P, S","h":"2-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Yellow Coneflower (Ratibida pinnata)","s":"N to D","u":"P, S","h":"3-5'","c":"Yellow","b":"JAS","cat":"Sunny Native","p":2.25,"j":false},{"n":"Zigzag Goldenrod (Solidago flexicaulis)","s":"N","u":"S, W","h":"1-3'","c":"Yellow","b":"ASO","cat":"Shade Native","p":2.25,"j":false}];

const COLOR_HEX = {'Purple':'#7B4F9E','Violet':'#6A5ACD','Blue':'#4A7FB5','Dark Blue':'#2A4F8B','Light Blue':'#7BAFDE','Lavender':'#9B7FBF','Pink':'#D4758C','Rose':'#C46B8A','Red':'#C14B4B','Dark Red':'#8B2252','Orange':'#D4854A','Yellow':'#CAAA4A','Cream':'#D4C99A','White':'#AAA298','Green':'#5E8B5E','Red Fall Color':'#C14B4B','OrangeRed Fall Color':'#D4654A','Vivid Red':'#C14B4B'};

function expandBloom(b){if(!b)return'';const m={A:'Apr',M:'May',S:'Sep',O:'Oct',N:'Nov'};const mo=[];let j=0;for(const c of b.split('')){if(c==='J'){j++;mo.push(j===1?'Jun':'Jul')}else{j=0;if(m[c])mo.push(m[c])}}return mo.length===0?b:mo.length===1?mo[0]:`${mo[0]}–${mo[mo.length-1]}`}
function expandSoil(s){return s?s.replace(/\bW\b/g,'Wet').replace(/\bN\b/g,'Normal').replace(/\bD\b/g,'Dry'):''}
function getColorDot(c){if(!c)return null;for(const[k,v]of Object.entries(COLOR_HEX)){if(c.toLowerCase().includes(k.toLowerCase()))return v}return'#8B7D6B'}

const CATS=['All Plants','Sunny Native','Shade Native','Shrubs & Trees','Grasses & Sedges','Ferns'];
function catMatch(p,f){if(f==='All Plants')return true;const c=p.cat.toLowerCase();if(f==='Sunny Native')return c==='sunny native'||c==='jumbo sun perennials';if(f==='Shade Native')return c==='shade native'||c==='jumbo shade perennials';if(f==='Shrubs & Trees')return c.includes('shrub')||c.includes('woody');if(f==='Grasses & Sedges')return c.includes('grass')||c.includes('sedge')||c.includes('rush');if(f==='Ferns')return c.includes('fern');return true}
const CAT_ICONS={'All Plants':'🌿','Sunny Native':'☀️','Shade Native':'🌲','Shrubs & Trees':'🌳','Grasses & Sedges':'🌾','Ferns':'🍃'};

const btn={border:'none',cursor:'pointer',WebkitTapHighlightColor:'transparent',touchAction:'manipulation'};

function Tag({icon,text}){return(<span style={{fontFamily:"'Crimson Pro',serif",fontSize:13,color:'#594A35',background:'#EDE5D4',padding:'4px 10px',borderRadius:6,whiteSpace:'nowrap',lineHeight:1.3,border:'1px solid #D6CBAF',display:'inline-flex',alignItems:'center',gap:4,boxShadow:'inset 0 -1px 0 rgba(0,0,0,0.04),inset 0 1px 0 rgba(255,255,255,0.5)'}}>{typeof icon==='string'?<span style={{fontSize:12}}>{icon}</span>:icon}{text}</span>)}

function PlantCard({plant,onAdd,qty}){
  const col=getColorDot(plant.c);const common=plant.n.split('(')[0].trim();
  const botan=plant.n.match(/\(([^)]+)\)/)?.[1]||'';const bee=plant.n.includes('BEE');
  return(
  <div style={{background:'#FFFDF5',borderRadius:4,border:'none',display:'flex',flexDirection:'column',position:'relative',
    boxShadow:'2px 3px 0 #C4B896, 0 4px 12px rgba(60,45,20,0.12)',overflow:'hidden',
    transform:'rotate(-0.3deg)',transition:'transform 0.15s'}}>
    {/* Seed-packet top band */}
    <div style={{background:col?`linear-gradient(135deg, ${col}CC, ${col})`:
      'linear-gradient(135deg, #8B9B6E, #6E8B58)',height:8,position:'relative'}}>
      <div style={{position:'absolute',bottom:0,left:0,right:0,height:3,
        background:'repeating-linear-gradient(90deg, transparent 0, transparent 8px, rgba(255,255,255,0.15) 8px, rgba(255,255,255,0.15) 9px)'}}/>
    </div>

    <div style={{padding:'16px 18px 18px',display:'flex',flexDirection:'column',gap:6,flex:1,
      backgroundImage:'linear-gradient(rgba(139,125,107,0.03) 1px, transparent 1px)',backgroundSize:'100% 24px'}}>
      
      {/* Badges */}
      <div style={{display:'flex',gap:6,flexWrap:'wrap',minHeight:plant.j||bee?26:0}}>
        {plant.j&&<span style={{background:'#3B5D2E',color:'#D4C99A',fontSize:13,fontWeight:700,fontFamily:"'Amatic SC',cursive",padding:'2px 12px',borderRadius:3,letterSpacing:'0.08em',textTransform:'uppercase',boxShadow:'1px 1px 0 rgba(0,0,0,0.15)'}}>Jumbo</span>}
        {bee&&<span style={{background:'#B8962E',color:'#FFF8E7',fontSize:13,fontWeight:700,fontFamily:"'Amatic SC',cursive",padding:'2px 12px',borderRadius:3,boxShadow:'1px 1px 0 rgba(0,0,0,0.15)'}}>🐝 Pollinator</span>}
      </div>

      {/* Name */}
      <div>
        <div style={{fontFamily:"'Amatic SC',cursive",fontSize:28,fontWeight:700,color:'#2C2416',lineHeight:1.1}}>{common}</div>
        <div style={{fontFamily:"'Crimson Pro',serif",fontSize:14,color:'#8B7D6B',fontStyle:'italic',marginTop:3,letterSpacing:'0.02em'}}>{botan}</div>
      </div>

      {/* Tags */}
      <div style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:6}}>
        {plant.h&&<Tag icon="📏" text={plant.h}/>}
        {plant.c&&col&&<Tag icon={<span style={{display:'inline-block',width:9,height:9,borderRadius:'50%',background:col,border:'1.5px solid rgba(0,0,0,0.15)',boxShadow:`0 0 3px ${col}44`,marginRight:2}}/>} text={plant.c}/>}
        {plant.b&&!['White','Purple','Pink,','Yellow','White flowers','White to','Small pinkish, yellow flowers'].includes(plant.b)&&<Tag icon="🌸" text={expandBloom(plant.b)}/>}
        {plant.u&&<Tag icon={plant.u.includes('W')?'🌲':plant.u.includes('S')?'⛅':'☀️'} text={plant.u.replace(/,\s*/g,', ')}/>}
        {plant.s&&<Tag icon="💧" text={expandSoil(plant.s)}/>}
      </div>

      {/* Price row */}
      <div style={{marginTop:'auto',display:'flex',alignItems:'center',justifyContent:'space-between',paddingTop:14,borderTop:'2px dashed #D6CBAF'}}>
        <span style={{fontFamily:"'Amatic SC',cursive",fontSize:34,fontWeight:700,color:'#3B5D2E',textShadow:'1px 1px 0 rgba(59,93,46,0.1)'}}>${plant.p.toFixed(2)}</span>
        {qty>0?(
          <div style={{display:'flex',alignItems:'center',background:'#3B5D2E',borderRadius:6,overflow:'hidden',boxShadow:'2px 2px 0 rgba(0,0,0,0.15)'}}>
            <button onClick={()=>onAdd(plant,-1)} style={{...btn,background:'transparent',color:'#D4C99A',width:50,height:50,fontSize:24,fontFamily:"'DM Sans',sans-serif"}}>−</button>
            <span style={{color:'#F0EBE0',fontFamily:"'Amatic SC',cursive",fontSize:28,fontWeight:700,minWidth:28,textAlign:'center'}}>{qty}</span>
            <button onClick={()=>onAdd(plant,1)} style={{...btn,background:'transparent',color:'#D4C99A',width:50,height:50,fontSize:24,fontFamily:"'DM Sans',sans-serif"}}>+</button>
          </div>
        ):(
          <button onClick={()=>onAdd(plant,1)} style={{...btn,background:'#3B5D2E',color:'#F0EBE0',padding:'13px 24px',borderRadius:6,fontFamily:"'Amatic SC',cursive",fontSize:22,fontWeight:700,display:'flex',alignItems:'center',gap:8,boxShadow:'2px 2px 0 rgba(0,0,0,0.15)',letterSpacing:'0.03em'}}>
            <span style={{fontSize:18,fontFamily:"'DM Sans',sans-serif",fontWeight:700}}>+</span> Add to Cart
          </button>
        )}
      </div>
    </div>
  </div>)}

export default function App(){
  const[search,setSearch]=useState('');
  const[cat,setCat]=useState('All Plants');
  const[cart,setCart]=useState({});
  const[showCart,setShowCart]=useState(false);

  const add=(p,d)=>{setCart(prev=>{const k=p.n;const q=(prev[k]?.qty||0)+d;if(q<=0){const{[k]:_,...r}=prev;return r}return{...prev,[k]:{plant:p,qty:q}}})};

  const filtered=useMemo(()=>PLANTS.filter(p=>{if(!catMatch(p,cat))return false;if(search){const q=search.toLowerCase();return p.n.toLowerCase().includes(q)||p.c.toLowerCase().includes(q)||p.cat.toLowerCase().includes(q)||p.s.toLowerCase().includes(q)}return true}),[search,cat]);

  const items=Object.values(cart);
  const count=items.reduce((s,i)=>s+i.qty,0);
  const total=items.reduce((s,i)=>s+i.qty*i.plant.p,0);

  return(
  <div style={{fontFamily:"'Crimson Pro',serif",background:'#D8CCAF',minHeight:'100vh',paddingBottom:count>0?90:20,
    backgroundImage:'url("data:image/svg+xml,%3Csvg width=\'6\' height=\'6\' viewBox=\'0 0 6 6\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Ccircle cx=\'1\' cy=\'1\' r=\'0.6\' fill=\'%23C4B896\' fill-opacity=\'0.3\'/%3E%3C/svg%3E")',backgroundSize:'12px 12px'}}>
    <link href="https://fonts.googleapis.com/css2?family=Amatic+SC:wght@400;700&family=Crimson+Pro:ital,wght@0,300;0,400;0,500;0,600;1,400&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet"/>
    <style>{`*{box-sizing:border-box}::-webkit-scrollbar{display:none}@keyframes fadeUp{from{opacity:0;transform:translateY(10px) rotate(-0.3deg)}to{opacity:1;transform:translateY(0) rotate(-0.3deg)}}.pc{animation:fadeUp .35s ease both}`}</style>

    {/* ===== CHALKBOARD HEADER ===== */}
    <div style={{background:'#1E2A1A',padding:'44px 24px 40px',textAlign:'center',position:'relative',overflow:'hidden',
      borderBottom:'8px solid #C4A96A',
      boxShadow:'0 4px 20px rgba(0,0,0,0.4), inset 0 0 80px rgba(0,0,0,0.3)',
      backgroundImage:`url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E")`,
    }}>
      {/* Chalk smudge effects */}
      <div style={{position:'absolute',top:0,left:0,right:0,bottom:0,
        background:'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.03) 0%, transparent 50%), radial-gradient(ellipse at 70% 70%, rgba(255,255,255,0.02) 0%, transparent 40%), radial-gradient(circle at 50% 50%, rgba(30,42,26,0.5) 0%, transparent 100%)'}}/>
      
      {/* Chalk decorative line top */}
      <div style={{position:'absolute',top:14,left:24,right:24,height:1,
        background:'linear-gradient(90deg, transparent, rgba(240,235,224,0.12), rgba(240,235,224,0.18), rgba(240,235,224,0.12), transparent)'}}/>
      <div style={{position:'absolute',bottom:14,left:24,right:24,height:1,
        background:'linear-gradient(90deg, transparent, rgba(240,235,224,0.12), rgba(240,235,224,0.18), rgba(240,235,224,0.12), transparent)'}}/>

      <div style={{position:'relative',zIndex:1}}>
        <div style={{fontFamily:"'Amatic SC',cursive",fontSize:16,fontWeight:700,color:'#C4A96A',letterSpacing:'0.3em',textTransform:'uppercase',marginBottom:10,
          textShadow:'0 0 8px rgba(196,169,106,0.3)'}}>
          ✦&nbsp; Unity Church Fundraiser &nbsp;✦
        </div>
        <h1 style={{fontFamily:"'Amatic SC',cursive",fontSize:58,fontWeight:700,color:'#F0EBE0',margin:0,lineHeight:1,
          textShadow:'0 0 20px rgba(240,235,224,0.08), 0 2px 4px rgba(0,0,0,0.3)',letterSpacing:'0.04em'}}>
          Native Plant Sale
        </h1>
        <div style={{fontFamily:"'Crimson Pro',serif",fontSize:17,fontWeight:300,fontStyle:'italic',color:'rgba(240,235,224,0.55)',marginTop:12,
          textShadow:'0 1px 2px rgba(0,0,0,0.3)'}}>
          Minnesota-grown natives for your garden
        </div>
        {/* Chalk underline */}
        <svg viewBox="0 0 200 8" style={{width:160,marginTop:12,opacity:0.2}}>
          <path d="M10 4 Q50 2 100 5 Q150 7 190 3" stroke="#F0EBE0" strokeWidth="2" fill="none" strokeLinecap="round"/>
        </svg>
      </div>
    </div>

    {/* ===== SEARCH ===== */}
    <div style={{padding:'18px 16px 6px'}}>
      <div style={{background:'#FFFDF5',borderRadius:8,border:'2px solid #B8A884',display:'flex',alignItems:'center',padding:'0 16px',
        boxShadow:'inset 0 2px 4px rgba(0,0,0,0.06), 2px 2px 0 rgba(0,0,0,0.06)'}}>
        <span style={{fontSize:20,marginRight:10,color:'#8B7D6B'}}>🔍</span>
        <input type="text" placeholder="Search plants..." value={search} onChange={e=>setSearch(e.target.value)}
          style={{border:'none',outline:'none',background:'transparent',fontFamily:"'Crimson Pro',serif",fontSize:18,fontStyle:'italic',color:'#2C2416',padding:'16px 0',width:'100%'}}/>
        {search&&<button onClick={()=>setSearch('')} style={{...btn,background:'#C4B896',color:'#594A35',borderRadius:4,width:28,height:28,fontSize:14,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontFamily:"'DM Sans',sans-serif"}}>✕</button>}
      </div>
    </div>

    {/* ===== CATEGORY PILLS ===== */}
    <div style={{display:'flex',gap:8,padding:'10px 16px 8px',overflowX:'auto',WebkitOverflowScrolling:'touch'}}>
      {CATS.map(c=>{const a=cat===c;return(
        <button key={c} onClick={()=>setCat(c)} style={{...btn,
          background:a?'#1E2A1A':'#FFFDF5',
          color:a?'#C4A96A':'#594A35',
          border:a?'2px solid #4A6E3A':'2px solid #B8A884',
          borderRadius:6,padding:'10px 18px',
          fontFamily:"'Amatic SC',cursive",fontSize:19,fontWeight:700,
          whiteSpace:'nowrap',flexShrink:0,letterSpacing:'0.03em',
          boxShadow:a?'2px 2px 0 rgba(0,0,0,0.2), inset 0 0 20px rgba(0,0,0,0.2)':'2px 2px 0 rgba(0,0,0,0.06)',
          transition:'all 0.15s',
        }}>{CAT_ICONS[c]} {c}</button>
      )})}
    </div>

    {/* ===== COUNT ===== */}
    <div style={{padding:'6px 20px 14px',fontFamily:"'Crimson Pro',serif",fontSize:15,fontStyle:'italic',color:'#8B7D6B'}}>
      {filtered.length} plant{filtered.length!==1?'s':''}{cat!=='All Plants'?` in ${cat}`:''}{search?` matching "${search}"`:''}</div>

    {/* ===== GRID ===== */}
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(320px, 1fr))',gap:16,padding:'0 16px 24px'}}>
      {filtered.map((p,i)=>(
        <div key={p.n+i} className="pc" style={{animationDelay:`${Math.min(i*.03,.5)}s`}}>
          <PlantCard plant={p} qty={cart[p.n]?.qty||0} onAdd={add}/>
        </div>
      ))}
    </div>

    {filtered.length===0&&<div style={{textAlign:'center',padding:'60px 20px',fontFamily:"'Amatic SC',cursive",fontSize:28,color:'#8B7D6B'}}>No plants match — try a different search!</div>}

    {/* ===== CART ===== */}
    {count>0&&(
    <div style={{position:'fixed',bottom:0,left:0,right:0,zIndex:100,
      background:'#1E2A1A',borderTop:'5px solid #C4A96A',
      boxShadow:'0 -4px 20px rgba(0,0,0,0.4)',
      backgroundImage:`url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E")`}}>
      {showCart&&(
      <div style={{maxHeight:'50vh',overflowY:'auto',padding:'16px 20px 8px'}}>
        {items.map(({plant:p,qty:q})=>(
        <div key={p.n} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px dashed rgba(196,169,106,0.2)'}}>
          <div style={{flex:1,marginRight:12}}>
            <div style={{fontFamily:"'Amatic SC',cursive",fontSize:22,fontWeight:700,color:'#F0EBE0'}}>{p.n.split('(')[0].trim()}</div>
            <div style={{fontFamily:"'Crimson Pro',serif",fontSize:13,color:'rgba(240,235,224,0.4)',fontStyle:'italic'}}>${p.p.toFixed(2)} each</div>
          </div>
          <div style={{display:'flex',alignItems:'center',background:'rgba(59,93,46,0.5)',borderRadius:4,overflow:'hidden',border:'1px solid rgba(196,169,106,0.2)'}}>
            <button onClick={()=>add(p,-1)} style={{...btn,background:'transparent',color:'#D4C99A',width:42,height:38,fontSize:20,fontFamily:"'DM Sans',sans-serif"}}>−</button>
            <span style={{color:'#C4A96A',fontSize:22,fontWeight:700,fontFamily:"'Amatic SC',cursive",minWidth:24,textAlign:'center'}}>{q}</span>
            <button onClick={()=>add(p,1)} style={{...btn,background:'transparent',color:'#D4C99A',width:42,height:38,fontSize:20,fontFamily:"'DM Sans',sans-serif"}}>+</button>
          </div>
          <div style={{fontFamily:"'Amatic SC',cursive",fontSize:24,fontWeight:700,color:'#C4A96A',minWidth:65,textAlign:'right'}}>${(p.p*q).toFixed(2)}</div>
        </div>))}
      </div>)}

      <button onClick={()=>setShowCart(!showCart)} style={{...btn,width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',padding:'16px 20px',background:'transparent'}}>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <div style={{background:'linear-gradient(135deg, #C4A96A, #B8962E)',color:'#1E2A1A',borderRadius:4,width:38,height:38,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Amatic SC',cursive",fontSize:22,fontWeight:700,boxShadow:'2px 2px 0 rgba(0,0,0,0.2)'}}>{count}</div>
          <span style={{fontFamily:"'Amatic SC',cursive",fontSize:22,fontWeight:700,color:'#F0EBE0'}}>{showCart?'Hide Cart':'View Cart'}</span>
        </div>
        <span style={{fontFamily:"'Amatic SC',cursive",fontSize:30,fontWeight:700,color:'#C4A96A',textShadow:'0 0 10px rgba(196,169,106,0.2)'}}>${total.toFixed(2)}</span>
      </button>
    </div>)}
  </div>)}
