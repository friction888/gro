// Passwords (owner, 2026-11-02): a strong password or a passphrase of random words, made on this machine (the
// browser's own random numbers), never sent or kept. Pure: given a source of random numbers, the password, the
// passphrase, and how strong each is (bits: how many tries it would take to guess, as a power of two).

/** A random whole number from 0 up to (not with) `n`. */
export type Rand = (n: number) => number;

/** The browser's random numbers, evenly spread (numbers past the last whole round are drawn again). */
export const cryptoRand: Rand = (n) => {
	const limit = Math.floor(0x100000000 / n) * n;
	const a = new Uint32Array(1);
	do crypto.getRandomValues(a);
	while (a[0]! >= limit);
	return a[0]! % n;
};

const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!#$%&*+-=?@^_~';

/** A password `length` long: letters and digits (ones that look alike, l 1 I O 0, left out), symbols if wanted; at
 * least one of each kind in it. */
export function password(length: number, symbols: boolean, rand: Rand): string {
	const sets = [LOWER, UPPER, DIGITS, ...(symbols ? [SYMBOLS] : [])];
	const all = sets.join('');
	for (;;) {
		const out = Array.from({ length }, () => all[rand(all.length)]!).join('');
		if (sets.every((s) => [...out].some((c) => s.includes(c)))) return out;
	}
}

/** A passphrase: `count` words joined by `sep`, each with a capital first letter if wanted, and a digit at the end. */
export function passphrase(count: number, sep: string, capitals: boolean, rand: Rand): string {
	const words = Array.from({ length: count }, () => {
		const w = WORDS[rand(WORDS.length)]!;
		return capitals ? w[0]!.toUpperCase() + w.slice(1) : w;
	});
	return words.join(sep) + sep + DIGITS[rand(DIGITS.length)];
}

/** How strong: bits of randomness in how it was made (not in what came out). */
export const passwordBits = (length: number, symbols: boolean) => Math.floor(length * Math.log2(LOWER.length + UPPER.length + DIGITS.length + (symbols ? SYMBOLS.length : 0)));
export const phraseBits = (count: number) => Math.floor(count * Math.log2(WORDS.length) + Math.log2(DIGITS.length));
/** In words: under 50 bits weak for an account, 50–70 good, more strong. */
export const strength = (bits: number) => (bits < 50 ? 'Weak' : bits < 70 ? 'Good' : 'Strong');

/** Short, common English words, easy to type and remember; each once. */
export const WORDS = `able acid acorn actor adapt admit adobe adult agent agile alarm album alert alien alley alpha amber angle ankle apple apron arbor arena argue armor arrow aspen atlas attic audio avoid awake award bacon badge bagel baker balmy bamboo banjo barn basil basin batch beach beard beast begin bench berry bike bingo birch bison blade blank blaze blend bliss block bloom blue board boat bonus boost booth bored bottle bound brain brass brave bread brick bride brief brisk broad brook broom brush bucket buddy budget buggy build bulb bunch bunny cabin cable cacao cache cactus camel camp canal candy canoe canvas cargo carol carpet carrot cart cedar chain chair chalk charm chart chase cheek cheer chess chest chili chip choir chord cider cinema circle civic claim clam clap class clay clerk click cliff climb clock cloud clover clown coach coast cobra cocoa coconut comet comic coral cord corn couch cough count court cove cover crab craft crane crate crawl crayon cream creek crisp crow crown crumb crust cube cupid curl curry curve cycle daily dairy daisy dance dash dawn decor deer delta denim depot desk dial diary diner disco ditch diver dock dodge dolphin donut door dough draft dragon drama dream dress drift drill drink drum duck dune dusk dust eagle early earth easel echo eclipse elbow elder elite elm ember empty enjoy entry envoy epic equal error essay event exact exit fable fabric facet faint fairy faith falcon fancy farm feast fence ferry fever fiber field fig film finch first fjord flag flame flash fleet flint float flock flood floor flour fluid flute focus foggy folk forest forge fork fossil found fox frame fresh frog frost fruit fudge fungi gala game garden garlic gate gauge gecko gem genie ghost giant ginger glad glass glide globe glove glow goat gold golf goose gorge grain grape graph grass gravy great green grid grill grin grove guard guest guide guitar gull habit hammer hand happy harbor harp hatch haven hawk hazel heart hedge helmet herb hero heron hill hobby honey hood hope horn horse hotel hound house humble humor hunt husky igloo image index ink inlet input iris iron island ivory jacket jade jam jazz jeans jelly jewel jolly judge juice jumbo jungle kayak kebab kettle key kiosk kite kitten kiwi knee knife knot koala label lace ladder lake lamp lane lantern laser latch lava lawn layer leaf lemon lens level lever light lilac lily lime linen lion llama lobby lodge logic lotus lucky lunar lunch lyric magic magnet maize mango manor maple marble march market mask meadow medal melon menu merit metal meteor mild mill mimic mint mirror mist mitten model mold monk month moose mosaic moss motor mound mouse movie mud mural music nacho nail navy nectar needle nest net noble noodle north notch novel nudge nugget nurse oasis oat ocean olive omega onion opera orbit orchid organ otter outer oval owl oxide oyster paddle page paint palm panda panel paper parade park parrot party pasta patch path pearl pebble pecan pedal penny pepper piano picnic pilot pine pixel pizza plaid plain plane plank plant plaza plum poem polar pond pony poppy porch potato pouch power prism prize proud pulse puma pupil puppy quail quartz queen quest quiet quilt quiz rabbit radar radio raft rain ranch rapid raven razor ready reef relay remix rhyme ribbon rice ridge ring ripple river road robin robot rocket rodeo roof rope rose rough route royal ruby rumba saddle safari saga sage salad salmon salsa salt sand satin sauce scarf scene scout sea seal season seed shade shark shelf shell shine ship shore silk silver siren sketch skate skier slate sled slope smile smoke snack snail snow soap soccer sock sofa solar sonic soup space spark spice spider spoon spring sprout squid stamp star steam steel stem stone stool storm story stove straw stream street sugar suit summit sun surf swan sweet swift swing syrup table taco tail talon tango tank tape target taxi tea teddy tempo tent thorn thumb tiger timber toast token tomato tonic topaz torch totem tower trail train treat tree trend tribe trophy truck tulip tuna tunnel turtle tutor twig umbrella unicorn union unit urban valley value vapor vase velvet venue verse vest video villa vine violin visit vivid vocal voyage wafer wagon waltz wand water wave wax weave whale wheat wheel whisk willow wind window wing winter wizard wolf wood wool world yacht yard yeast yodel yogurt young zebra zero zest zigzag zinc zone`.split(' ');
