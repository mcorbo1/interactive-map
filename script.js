
// ----------- SETTINGS

const NYC_CENTER = { lat: 40.710762, lng: -73.995200 };
const DEFAULT_ZOOM = 14;  // the zoom the map starts at. Bigger numbers are closer in.
const WTC_CORNER = { lat: 40.71075, lng: -74.012972};
const CIRCLE_RADIUS = 2414.02;  // in meters (1.5 miles)

// Rough edges of my zone. Move, add or remove points to reshape it, but keep
// them in order: they go clockwise, like walking around the edge of the zone.
const HOUSTON_STREET = [
    // From west to east
    { lat: 40.729173, lng: -74.011792 },  // Hudson River
    { lat: 40.7292, lng: -74.0111 },
    { lat: 40.7284, lng: -74.0031 },
    { lat: 40.7277, lng: -74.0014 },
    { lat: 40.7253, lng: -73.9965 },
    { lat: 40.7243, lng: -73.9928 },
    { lat: 40.7230, lng: -73.9888 },
    { lat: 40.7207, lng: -73.9814 },
    { lat: 40.7188, lng: -73.9749 },
    { lat: 40.7182, lng: -73.9728 }       // East River
];
const EAST_RIVER = [
    // Down the East River, just off the Manhattan shore
    { lat: 40.7135, lng: -73.9748 },
    { lat: 40.7105, lng: -73.9765 },
    { lat: 40.709378, lng: -73.986431 }
    // { lat: 40.7092, lng: -73.9800 }
];
// (the curved Brooklyn edge goes here: see buildBrooklynArc)
const HARBOR_TO_HUDSON = [
    // Between Brooklyn and Governors Island, then around the Battery
    { lat: 40.6935, lng: -74.0085 },
    { lat: 40.6990, lng: -74.0140 },
    { lat: 40.7015, lng: -74.0175 },
    // Up the Hudson River, just off the Manhattan shore
    { lat: 40.7040, lng: -74.0200 },
    { lat: 40.7065, lng: -74.0200 },
    { lat: 40.7130, lng: -74.0185 }, // left of North Cove (irrelevant)
    { lat: 40.719029, lng: -74.017339 }, // top left corner of battery park city
    { lat: 40.718693, lng: -74.013593 } // pulling zone back to west shore
    // (the zone then joins back up with the start of HOUSTON_STREET)
    // { lat: 40.719029, lng: -74.017339 }, // left of laight street (OLD)
    // { lat: 40.7295, lng: -74.0150 } // left of houston street (OLD)
];

// A line across lower Manhattan, from the Hudson River to the East River
const CANAL_STREET_PATH = [
    // Along Canal Street, from west to east
    { lat: 40.725312, lng: -74.012493 },  // Hudson River
    { lat: 40.7249, lng: -74.0096 },
    { lat: 40.7235, lng: -74.0077 },
    { lat: 40.7225, lng: -74.0064 },
    { lat: 40.72143, lng: -74.00471 },
    { lat: 40.7194, lng: -74.00188 },
    { lat: 40.71724, lng: -73.99888 },
    { lat: 40.71602, lng: -73.99545 },
    { lat: 40.71501, lng: -73.99223 },
    { lat: 40.71413, lng: -73.98932 },  // Canal Street meets East Broadway
    { lat: 40.71432, lng: -73.98717 },  // East Broadway meets Clinton Street
    // Down Clinton Street
    { lat: 40.7130, lng: -73.98698 },
    { lat: 40.7107, lng: -73.98662 },
    { lat: 40.709378, lng: -73.986431 }     // East River
];

const LINE_THICKNESS = 3;  // in pixels, for the yellow lines

const HIGHLIGHT_COLOR = "cyan";   // for a street you searched for
const HIGHLIGHT_THICKNESS = 7;    // in pixels
const MAX_STREET_SUGGESTIONS = 4;

// Short ways of typing street names, and what they stand for.
// ("st" is handled in simplifyStreetName, since it can mean "street" or "saint")
const ABBREVIATIONS = {
    ave: "avenue", av: "avenue", pl: "place", rd: "road", ln: "lane", sq: "square",
    dr: "drive", blvd: "boulevard", blv: "boulevard", blvrd: "boulevard",
    expy: "expressway", expwy: "expressway", pkwy: "parkway", pky: "parkway", hwy: "highway",
    ct: "court", ter: "terrace", terr: "terrace", cir: "circle", aly: "alley", wy: "way",
    plz: "plaza", pk: "park", hts: "heights", ctr: "center", pt: "point", ext: "extension",
    brg: "bridge", tunl: "tunnel", tpke: "turnpike",
    first: "1st", second: "2nd", third: "3rd", fourth: "4th", fifth: "5th", sixth: "6th",
    seventh: "7th", eighth: "8th", ninth: "9th", tenth: "10th", eleventh: "11th", twelfth: "12th"
};
// These only count at the start of a name, like "w 4th st"
const FIRST_WORD_ABBREVIATIONS = { n: "north", s: "south", e: "east", w: "west", st: "saint", ft: "fort", mt: "mount" };

// A rectangle around the five boroughs. Search looks inside it first.
const NYC_BOUNDS = { north: 40.92, south: 40.49, east: -73.70, west: -74.26 };

// A clicked pin shows the nearest street corner if it's within the first
// distance. If not, it shows the closest numbered address within the second.
// If there's nothing close enough (like in the river), it shows coordinates.
const MAX_CORNER_DISTANCE = 150;   // in meters
const MAX_ADDRESS_DISTANCE = 250;  // in meters

// The kinds of map a link can ask for ("hybrid" is satellite photos plus street names)
const MAP_TYPES = ["hybrid", "satellite", "roadmap", "terrain"];


// ----------- PAGE ELEMENTS

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const clearButton = document.getElementById("clear-button");
const suggestionsBox = document.getElementById("suggestions-box");
const suggestionsList = document.getElementById("suggestions-list");
const suggestionsCredit = document.getElementById("suggestions-credit");
const searchMessage = document.getElementById("search-message");
const transitCheckbox = document.getElementById("transit-checkbox");
const namesCheckbox = document.getElementById("names-checkbox");
const satelliteCheckbox = document.getElementById("satellite-checkbox");
const resetButton = document.getElementById("reset-button");
const exitButton = document.getElementById("exit-button");
const mapSettings = document.getElementById("map-settings");
const settingsButton = document.getElementById("settings-button");
const pinRows = document.getElementById("pin-rows");
const copyButton = document.getElementById("copy-button");


// ----------- VALUES THAT CHANGE WHILE THE PAGE RUNS

let map;
let transitLayer;
let sessionToken = null;  // groups the requests of one search together for billing
let typingTimer;          // lets us wait for a pause in typing
let latestSearch = 0;     // lets us ignore answers to out-of-date searches
let shownPredictions = null;  // Google's suggestions on screen now, or null if they haven't arrived
let hasChosen = false;    // true if the search box shows something already chosen, not typing
let highlightLines = [];  // the lines drawn over the highlighted street, if there is one

const pins = [];          // every pin, in order. Each has an address, a marker, and maybe a ghost.
let clickTimer;           // lets us tell a single click from a double-click
let hoveredPin = null;    // the pin showing an "x": the mouse is on it, or it was tapped once
let usingTouch = false;   // true if the last thing to touch the screen was a finger, not a mouse
let justClosedSettings = false;  // true if the latest tap was the one that closed the map settings
let copyTimer;            // changes "Copied!" back to the copy button's normal label


// ----------- MAP SCRIPTING

// Google calls this function once its code has loaded
// (see "callback=initMap" at the bottom of index.html)
function initMap() {
    // Read this first, because the URL starts changing as soon as the map is set up
    const saved = readUrl();
    if (saved.transit !== null) {
        transitCheckbox.checked = saved.transit;
    }
    if (saved.names !== null) {
        namesCheckbox.checked = saved.names;
    }
    satelliteCheckbox.checked = ["hybrid", "satellite"].includes(saved.mapType);

    map = new google.maps.Map(document.getElementById("map"), {
        center: saved.center,
        zoom: saved.zoom,
        mapTypeId: saved.mapType,
        clickableIcons: false,
        isFractionalZoomEnabled: true,  // allow in-between zooms like 12.4, not just 12 or 13
        gestureHandling: "greedy",      // scrolling over the map always zooms it
        fullscreenControl: false,       // the map already fills the page
        mapTypeControl: false           // we have our own "Satellite view" checkbox
    });

    // "Map settings" goes in the bottom left corner, above the Google logo
    map.controls[google.maps.ControlPosition.LEFT_BOTTOM].push(mapSettings);
    mapSettings.hidden = false;
    setUpSettings();

    // "Reset view" goes in the bottom right, to the left of pegman
    // (styles.css sets the exact spot)
    map.getDiv().append(resetButton);
    resetButton.hidden = false;

    // Subway (and other transit) lines, shown or hidden by the checkbox
    transitLayer = new google.maps.TransitLayer();
    updateTransitLines();
    transitCheckbox.addEventListener("change", updateTransitLines);

    // Names of businesses, parks and other places, shown or hidden by the checkbox
    updatePlaceNames();
    namesCheckbox.addEventListener("change", updatePlaceNames);

    // Satellite photos (with street names) if the box is checked, or the plain map if not
    satelliteCheckbox.addEventListener("change", function() {
        map.setMapTypeId(satelliteCheckbox.checked ? "hybrid" : "roadmap");
    });

    const brooklynArc = buildBrooklynArc();

    // DIMMED ZONE (turned off): to bring it back, uncomment the next line
    // and the dimOutsideZone function further down
    // dimOutsideZone([...HOUSTON_STREET, ...EAST_RIVER, ...brooklynArc, ...HARBOR_TO_HUDSON]);

    // The yellow lines. Two of them sit exactly on the edge of the zone.
    drawLine(HOUSTON_STREET);
    drawLine(brooklynArc);
    drawLine(CANAL_STREET_PATH);

    // Go back to the starting view
    resetButton.addEventListener("click", function() {
        map.setCenter(NYC_CENTER);
        map.setZoom(DEFAULT_ZOOM);
    });

    setUpStreetView();
    copyButton.addEventListener("click", copyTable);
    setUpPins();
    restorePins(saved.pins);
    setUpUrl();

    // Start listening to the search box now that Google's code is ready
    searchInput.addEventListener("input", handleTyping);
    searchForm.addEventListener("submit", handleEnter);
    clearButton.addEventListener("click", clearSearch);
}

// With a mouse or keyboard, styles.css opens the settings all by itself.
// Fingers can't hover, so on a touchscreen, tapping the button opens and closes them.
function setUpSettings() {
    settingsButton.addEventListener("click", function() {
        if (usingTouch) {
            mapSettings.classList.toggle("open");
        }
    });

    // Tapping anywhere else closes them. "true" means we hear about the tap
    // first, before the map can keep it to itself.
    document.addEventListener("pointerdown", function(event) {
        justClosedSettings = mapSettings.classList.contains("open") && !mapSettings.contains(event.target);
        if (justClosedSettings) {
            mapSettings.classList.remove("open");
        }
    }, true);
}

// Shows the transit lines if the box is checked, and hides them if it isn't
function updateTransitLines() {
    if (transitCheckbox.checked) {
        transitLayer.setMap(map);
    } else {
        transitLayer.setMap(null);  // null means "not on any map"
    }
}

// Shows the names and icons of places if the box is checked, and hides them if
// it isn't. Google calls these places "poi", for "points of interest".
function updatePlaceNames() {
    const visibility = namesCheckbox.checked ? "on" : "off";
    map.setOptions({
        styles: [
            { featureType: "poi", elementType: "labels", stylers: [{ visibility: visibility }] }
        ]
    });
}

// Drops a pin where Street View opens, and shows an exit button while it's open
function setUpStreetView() {
    const streetView = map.getStreetView();
    let startingPin = null;  // the pin for the spot where pegman was dropped

    streetView.setOptions({ enableCloseButton: false });  // Google's own is hidden behind the search panel

    exitButton.addEventListener("click", function() {
        streetView.setVisible(false);
    });

    // This runs however Street View opens or closes, including with the Esc key
    streetView.addListener("visible_changed", function() {
        const isOpen = streetView.getVisible();
        exitButton.hidden = !isOpen;
        resetButton.hidden = isOpen;  // it only makes sense on the map

        if (isOpen) {
            // Wait a moment, so Street View has settled on its exact position
            setTimeout(function() {
                const position = streetView.getPosition();
                if (!position) {
                    return;
                }
                addClickedPin(position);
                startingPin = pins[pins.length - 1];  // the one we just added
                // Pins show up in Street View too, and this one would be right
                // in your face, so keep it hidden until you exit
                startingPin.marker.setVisible(!streetView.getVisible());
            }, 500);
        } else if (startingPin) {
            startingPin.marker.setVisible(true);
            startingPin = null;
        }
    });
}

// Makes the points of the Brooklyn edge: part of the 1.5 mile circle around
// WTC_CORNER. Degrees work like a compass: 90 is east and 180 is south.
function buildBrooklynArc() {
    const arc = [];
    for (let degrees = 105; degrees <= 168; degrees++) {
        arc.push(google.maps.geometry.spherical.computeOffset(WTC_CORNER, CIRCLE_RADIUS, degrees));
    }
    return arc;
}

// Draws a yellow line through a list of points. A Polyline is like a Polygon,
// but it doesn't join the last point back to the first.
function drawLine(points) {
    new google.maps.Polyline({
        map: map,
        path: points,
        strokeColor: "yellow",
        strokeWeight: LINE_THICKNESS,
        clickable: false
    });
}

// DIMMED ZONE (turned off): uncomment from here down to "END OF DIMMED ZONE"
// Covers the map with a see-through dark sheet that has a zone-shaped hole in it
// function dimOutsideZone(zone) {
//     // The sheet: a huge rectangle, listed clockwise
//     const west = WTC_CORNER.lng - 85;
//     const east = WTC_CORNER.lng + 85;
//     const sheet = [
//         { lat: 85, lng: west },
//         { lat: 85, lng: east },
//         { lat: -85, lng: east },
//         { lat: -85, lng: west }
//     ];
//
//     // The hole must go the opposite way (counterclockwise) to count as a hole.
//     // slice() makes a copy, so reversing it doesn't change the original zone.
//     const hole = zone.slice().reverse();
//
//     new google.maps.Polygon({
//         map: map,
//         paths: [sheet, hole],
//         strokeWeight: 0,      // no outline
//         fillColor: "black",
//         fillOpacity: 0.2,     // 0 = no dimming, 1 = solid black
//         clickable: false
//     });
// }
// END OF DIMMED ZONE


// ----------- PINS

function setUpPins() {
    // Remember whether a finger or a mouse is being used. "true" means we hear
    // about it before Google's own code does.
    window.addEventListener("pointerdown", checkForTouch, true);
    window.addEventListener("pointermove", checkForTouch, true);

    // Google only counts it as a click if the map wasn't dragged, so panning
    // never drops a pin. Double-clicking zooms in, so wait a moment to make
    // sure a click isn't the first half of a double-click.
    map.addListener("click", function(event) {
        clearTimeout(clickTimer);
        // Tapping away from the map settings just closes them
        if (justClosedSettings) {
            return;
        }
        // On a touch screen, tapping away from a pin with an "x" just cancels the "x"
        if (usingTouch && hoveredPin) {
            setHoveredPin(null);
            return;
        }
        clickTimer = setTimeout(function() {
            addClickedPin(event.latLng);
        }, 300);
    });
    map.addListener("dblclick", function() {
        clearTimeout(clickTimer);
    });
}

// Adds a numbered pin to the map and the table, and returns it
function addPin(position, address) {
    const pin = { address: address, marker: null, ghost: null };
    pin.marker = createPinMarker(pin, { position: position });

    pins.push(pin);
    updatePins();
    return pin;
}

function checkForTouch(event) {
    usingTouch = event.pointerType === "touch";
}

// Puts a marker on the map that turns into an "x" when hovered over, and
// deletes its pin when clicked. Fingers can't hover, so on a touch screen the
// first tap shows the "x" and the second tap deletes the pin.
// Real pins and ghost pins are both made here, so they behave the same way.
function createPinMarker(pin, options) {
    const marker = new google.maps.Marker({ map: map, title: "Delete this pin", ...options });
    marker.addListener("mouseover", function() {
        // Phones pretend a tap is also a mouse hovering, so ignore that
        if (!usingTouch) {
            setHoveredPin(pin);
        }
    });
    marker.addListener("mouseout", function() {
        if (!usingTouch) {
            setHoveredPin(null);
        }
    });
    marker.addListener("click", function() {
        if (usingTouch && hoveredPin !== pin) {
            setHoveredPin(pin);  // first tap
        } else {
            deletePin(pin);
        }
    });
    return marker;
}

// Drops the pin right away, then fills in its address once we've looked it up
async function addClickedPin(position) {
    const pin = addPin(position, "Looking up address...");
    const result = await describePosition(position);
    if (!pins.includes(pin)) {
        return;  // the pin was deleted while we were looking it up
    }

    pin.address = result.address;

    // GHOST PINS (turned off): to bring them back, uncomment from "if" to the last "}"
    // if (result.corner) {
    //     // The ghost: a see-through pin on the exact street corner
    //     pin.ghost = createPinMarker(pin, {
    //         position: result.corner,
    //         opacity: 0.5,
    //         zIndex: -1000000  // keep it underneath the real pins
    //     });
    // }

    updatePins();
}

function deletePin(pin) {
    if (!pins.includes(pin)) {
        return;  // already deleted, like by the first half of a double-click
    }
    if (hoveredPin === pin) {
        hoveredPin = null;
    }
    pin.marker.setMap(null);  // take it off the map
    if (pin.ghost) {
        pin.ghost.setMap(null);
    }
    pins.splice(pins.indexOf(pin), 1);  // take it out of the list
    updatePins();
}

// Moves the "x" to this pin, or removes it if "pin" is null
function setHoveredPin(pin) {
    const oldPin = hoveredPin;
    hoveredPin = pin;
    if (oldPin) {
        updatePinLabel(oldPin);  // back to its number
    }
    if (pin) {
        updatePinLabel(pin);
    }
}

// Writes the pin's number on it, or an "x" if it's the hovered one
function updatePinLabel(pin) {
    const number = pins.indexOf(pin) + 1;  // lists count from 0, but people count from 1
    if (number === 0) {
        return;  // indexOf gives -1 when the pin isn't in the list, so it was deleted
    }

    const label = { text: String(number), color: "white", fontWeight: "bold" };
    if (pin === hoveredPin) {
        label.text = "×";
        label.fontSize = "22px";
    }
    pin.marker.setLabel(label);
    if (pin.ghost) {
        pin.ghost.setLabel(label);
    }
}

// Numbers the pins 1, 2, 3... and rebuilds the table to match
function updatePins() {
    pinRows.replaceChildren();  // remove the old rows

    pins.forEach(function(pin, index) {
        const number = index + 1;
        updatePinLabel(pin);

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "×";
        button.setAttribute("aria-label", "Delete location " + number);  // for screen readers
        button.addEventListener("click", function() {
            deletePin(pin);
        });

        const row = pinRows.insertRow();
        row.insertCell().textContent = String(number);
        row.insertCell().textContent = pin.address;
        row.insertCell().append(button);
    });

    copyButton.disabled = pins.length === 0;  // nothing to copy without pins
    updateUrl();
}

// Copies the table as plain text, with one numbered line per pin and a link to
// the map at the bottom
function copyTable() {
    const lines = ["Pin Locations"];
    pins.forEach(function(pin, index) {
        lines.push(String(index + 1) + ". " + pin.address);
    });
    lines.push("\nLink to map: " + String(buildUrl()))
    copyText(lines.join("\n"));  // "\n" means a new line
}

// Copies some text, and says so on the copy button for 2 seconds before changing
// it back to its normal label
async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        copyButton.textContent = "Copied!";
    } catch (error) {
        console.error(error);
        copyButton.textContent = "Copy failed";
    }

    clearTimeout(copyTimer);
    copyTimer = setTimeout(function() {
        copyButton.textContent = "Copy table";
    }, 2000);
}


// ----------- SHAREABLE URL

// Everything needed to come back to this exact map is kept in the URL, after a
// "#". It looks like this, with one "pin" for each pin, in order.
// Only positions are saved: cross streets are looked up again when a link is opened.
// #pin=40.715530,-74.002880&view=40.710762,-73.995200,14&map=hybrid&transit=0&names=0

// Keeps the URL in the address bar up to date
function setUpUrl() {
    map.addListener("idle", updateUrl);  // "idle" means the map has stopped moving
    map.addListener("maptypeid_changed", updateUrl);
    transitCheckbox.addEventListener("change", updateUrl);
    namesCheckbox.addEventListener("change", updateUrl);

    // Pasting another link into this tab only changes the part after the "#",
    // which doesn't reload the page by itself. (updateUrl doesn't set this off.)
    window.addEventListener("hashchange", function() {
        window.location.reload();
    });
}

// Swaps in the new URL without reloading or adding to the Back button's history
function updateUrl() {
    try {
        window.history.replaceState(null, "", buildUrl());
    } catch (error) {
        console.error("Could not update the URL:", error);  // the link in "Copy table" still works
    }
}

function buildUrl() {
    const values = new URLSearchParams();
    for (const pin of pins) {
        values.append("pin", formatPosition(pin.marker.getPosition()));
    }

    const zoom = Number(map.getZoom().toFixed(2));  // Number() turns "14.00" into 14
    values.set("view", formatPosition(map.getCenter()) + "," + zoom);
    values.set("map", map.getMapTypeId());
    values.set("transit", transitCheckbox.checked ? "1" : "0");
    values.set("names", namesCheckbox.checked ? "1" : "0");

    // Commas are fine in this part of a URL, and shorter than their code, "%2C"
    const hash = values.toString().replaceAll("%2C", ",");
    return window.location.href.split("#")[0] + "#" + hash;
}

// Six decimal places is accurate to about 10 centimeters
function formatPosition(position) {
    return position.lat().toFixed(6) + "," + position.lng().toFixed(6);
}

// The opposite of buildUrl. Anything missing or broken gets its usual starting
// value, or null for a checkbox, which means "leave it alone".
function readUrl() {
    const values = new URLSearchParams(window.location.hash.slice(1));  // slice(1) skips the "#"

    const view = values.get("view") || "";
    const center = readPosition(view);
    const zoom = parseFloat(view.split(",")[2]);
    const mapType = values.get("map");

    const savedPins = [];
    for (const text of values.getAll("pin")) {
        const position = readPosition(text);
        if (position) {
            savedPins.push(position);
        }
    }

    return {
        center: center || NYC_CENTER,
        zoom: Number.isFinite(zoom) ? zoom : DEFAULT_ZOOM,
        mapType: MAP_TYPES.includes(mapType) ? mapType : "hybrid",
        transit: values.has("transit") ? values.get("transit") === "1" : null,
        names: values.has("names") ? values.get("names") === "1" : null,
        pins: savedPins
    };
}

// Turns text that starts like "40.71,-74.01" into a position, or null if it can't
function readPosition(text) {
    const [lat, lng] = text.split(",").map(parseFloat);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        return { lat: lat, lng: lng };
    }
    return null;
}

// Puts the pins from the URL back on the map, in the same order, and finds the
// nearest cross streets for each one
function restorePins(positions) {
    for (const position of positions) {
        addClickedPin(new google.maps.LatLng(position));
    }
}


// ----------- ADDRESSES FOR CLICKED PINS

// Tries the nearest cross streets, then the closest numbered address, and
// falls back to plain coordinates if neither one works. Returns the text to
// show, plus the position of the street corner if that's what it found.
async function describePosition(position) {
    const corner = findCrossStreets(position);
    if (corner) {
        return { address: corner.name, corner: corner.position };
    }

    try {
        const address = await findNumberedAddress(position);
        if (address) {
            return { address: address, corner: null };
        }
    } catch (error) {
        console.error("Address lookup failed:", error);
    }

    const coordinates = position.lat().toFixed(5) + ", " + position.lng().toFixed(5);
    return { address: coordinates, corner: null };
}

// Returns the name and position of the closest street corner, or null if none is
// close enough. STREET_CORNERS is the long list in street-corners.js.
function findCrossStreets(position) {
    let closest = null;
    let closestDistance = MAX_CORNER_DISTANCE;
    for (const [lat, lng, name] of STREET_CORNERS) {
        const corner = { lat: lat, lng: lng };
        const distance = google.maps.geometry.spherical.computeDistanceBetween(position, corner);
        if (distance <= closestDistance) {
            closest = { name: name, position: corner };
            closestDistance = distance;
        }
    }
    return closest;
}

// Asks Google for addresses near a position, and returns the closest one that
// has a house number, or null if there isn't one close enough
async function findNumberedAddress(position) {
    const { Geocoder } = await google.maps.importLibrary("geocoding");
    const response = await new Geocoder().geocode({ location: position, fulfillOnZeroResults: true });

    let closest = null;
    let closestDistance = MAX_ADDRESS_DISTANCE;
    for (const result of response.results) {
        const hasNumber = result.address_components.some(function(part) {
            return part.types.includes("street_number");
        });
        const distance = google.maps.geometry.spherical.computeDistanceBetween(position, result.geometry.location);
        if (hasNumber && distance <= closestDistance) {
            closest = result.formatted_address;
            closestDistance = distance;
        }
    }
    return closest;
}


// ----------- SEARCH

// Forgets the last search: its suggestions, its message and its highlighted street
function resetSearch() {
    clearTimeout(typingTimer);
    latestSearch++;  // any search still in progress is now out of date
    hideSuggestions();
    clearHighlight();
    searchMessage.textContent = "";
}

// Puts what was chosen in the search box, where it stays until it's cleared or changed
function showChosen(text) {
    searchInput.value = text;
    clearButton.hidden = false;
    hasChosen = true;
}

// Runs when the "x" is clicked
function clearSearch() {
    resetSearch();
    searchInput.value = "";
    clearButton.hidden = true;
    hasChosen = false;
    searchInput.focus();  // ready to type again right away
}

// Runs on every change to the text. Matching streets show up right away, because
// they're in our own list. For places, wait for a 500ms pause before searching,
// so we don't send Google a request for every single letter.
function handleTyping() {
    resetSearch();
    hasChosen = false;
    clearButton.hidden = searchInput.value === "";
    showSuggestions(null);
    typingTimer = setTimeout(async function() {
        const predictions = await getPredictions();
        if (predictions) {
            showSuggestions(predictions);
        }
    }, 500);
}

// Runs when Enter is pressed: pick the first thing in the list of suggestions.
// That's a street if any match, and otherwise Google's top result.
async function handleEnter(event) {
    event.preventDefault();  // stop the form from reloading the page
    if (hasChosen) {
        return;  // it's already on the map, so don't add it again
    }
    clearTimeout(typingTimer);

    const streets = findStreets(searchInput.value);
    if (streets.length > 0) {
        selectStreet(streets[0]);
        return;
    }

    // Reuse the suggestions already found for this text. Only ask Google
    // if there aren't any yet (Enter was pressed before they arrived).
    let predictions = shownPredictions;
    if (predictions === null) {
        predictions = await getPredictions();
    }

    if (predictions && predictions.length > 0) {
        selectPlace(predictions[0]);
    }
}

// Asks Google for suggestions. Returns a list of them, or null if there was
// nothing to search for, something went wrong, or a newer search has started.
async function getPredictions() {
    latestSearch++;
    const thisSearch = latestSearch;

    const text = searchInput.value.trim();
    if (text === "") {
        return null;
    }

    if (sessionToken === null) {
        sessionToken = new google.maps.places.AutocompleteSessionToken();
    }

    try {
        // First look only inside NYC ("restriction" = nothing outside the rectangle)
        let predictions = await askGoogle({
            input: text,
            locationRestriction: NYC_BOUNDS,
            sessionToken: sessionToken
        });

        if (thisSearch !== latestSearch) {
            return null;
        }

        // Nothing in NYC? Then look everywhere ("bias" = prefer NYC, but allow anywhere)
        if (predictions.length === 0) {
            predictions = await askGoogle({
                input: text,
                locationBias: NYC_BOUNDS,
                sessionToken: sessionToken
            });

            if (thisSearch !== latestSearch) {
                return null;
            }
        }

        const foundNothing = predictions.length === 0 && findStreets(text).length === 0;
        searchMessage.textContent = foundNothing ? "No places found." : "";
        return predictions;
    } catch (error) {
        console.error(error);
        if (thisSearch === latestSearch) {
            searchMessage.textContent = "Search failed. Open the browser console for details.";
        }
        return null;
    }
}

// Sends one autocomplete request to Google and returns the list of places in the answer
async function askGoogle(request) {
    const response = await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
    return response.suggestions
        .map(function(suggestion) { return suggestion.placePrediction; })
        .filter(function(prediction) { return prediction; });
}

// Lists the matching streets, then Google's suggestions below them.
// "predictions" is null while we're still waiting for Google.
function showSuggestions(predictions) {
    shownPredictions = predictions;
    suggestionsList.replaceChildren();  // remove the old suggestions

    for (const street of findStreets(searchInput.value).slice(0, MAX_STREET_SUGGESTIONS)) {
        addSuggestion(street.label + " (highlight street)", function() {
            selectStreet(street);
        });
    }

    const places = predictions || [];
    for (const prediction of places) {
        addSuggestion(prediction.text.text, function() {
            selectPlace(prediction);
        });
    }

    suggestionsCredit.hidden = places.length === 0;  // the streets aren't from Google
    suggestionsBox.hidden = suggestionsList.children.length === 0;
}

// Adds one clickable button to the list of suggestions
function addSuggestion(text, whenClicked) {
    const button = document.createElement("button");
    button.type = "button";  // so clicking it doesn't submit the form
    button.textContent = text;
    button.addEventListener("click", whenClicked);

    const item = document.createElement("li");
    item.append(button);
    suggestionsList.append(item);
}

function hideSuggestions() {
    shownPredictions = null;
    suggestionsBox.hidden = true;
}

// Looks up where the chosen place is, then drops a numbered pin and centers the map there
async function selectPlace(prediction) {
    resetSearch();
    showChosen(prediction.text.text);
    const thisSearch = latestSearch;

    // Choosing a place ends this search session; the next search gets a new token
    sessionToken = null;

    try {
        // A suggestion is only a name, so ask Google for the location too
        const place = prediction.toPlace();
        await place.fetchFields({ fields: ["location"] });

        addPin(place.location, prediction.text.text);
        map.setCenter(place.location);
        map.setZoom(15);
    } catch (error) {
        console.error(error);
        if (thisSearch === latestSearch) {
            hasChosen = false;  // so pressing Enter tries again
            searchMessage.textContent = "Could not load " + prediction.text.text + ". Open the browser console for details.";
        }
    }
}


// ----------- HIGHLIGHTED STREETS

// Writes a street name one standard way, so "Worth St." and "worth street" match
function simplifyStreetName(text) {
    const words = text.toLowerCase()
        .replace(/[.,'’]/g, "")
        .replace(/[-–]/g, " ")
        .split(" ")
        .filter(function(word) { return word !== ""; });
    if (words.length < 2) {
        return words.join(" ");  // "st" could still be the start of "Stanton", so leave it alone
    }

    return words.map(function(word, index) {
        if (index === 0 && FIRST_WORD_ABBREVIATIONS[word]) {
            return FIRST_WORD_ABBREVIATIONS[word];
        }
        if (word === "st") {
            return "street";
        }
        return ABBREVIATIONS[word] || word;
    }).join(" ");
}

// Returns the streets that match the text, best matches first. STREET_LINES is
// the long list in street-lines.js.
function findStreets(text) {
    const search = simplifyStreetName(text);
    if (search === "") {
        return [];
    }

    const matches = [];
    for (const [name, borough, lines] of STREET_LINES) {
        const simpleName = simplifyStreetName(name);
        const nameAndBorough = simpleName + " " + borough.toLowerCase();

        // Look for the text at the start of any word, so "4th" finds "West 4th Street"
        const spot = (" " + nameAndBorough).indexOf(" " + search);
        // The borough alone doesn't count, or "brooklyn" would match every street there
        if (spot === -1 || spot >= simpleName.length) {
            continue;
        }

        const isFullName = search === simpleName || search === nameAndBorough;
        matches.push({
            label: name + ", " + borough,
            lines: lines,
            rank: isFullName ? 0 : (spot === 0 ? 1 : 2)  // smaller is better
        });
    }
    return matches.sort(function(a, b) { return a.rank - b.rank; });
}

// Highlights a street and zooms to fit it. This doesn't add any pins.
function selectStreet(street) {
    resetSearch();
    showChosen(street.label);

    const bounds = new google.maps.LatLngBounds();
    // A street can be in several pieces, like the two sides of a divided avenue
    for (const line of street.lines) {
        const path = line.map(function([lat, lng]) { return { lat: lat, lng: lng }; });
        path.forEach(function(point) { bounds.extend(point); });
        highlightLines.push(new google.maps.Polyline({
            map: map,
            path: path,
            strokeColor: HIGHLIGHT_COLOR,
            strokeOpacity: 0.8,
            strokeWeight: HIGHLIGHT_THICKNESS,
            clickable: false  // so clicking on the street still drops a pin
        }));
    }

    // Show at least 150 meters each way, so tiny streets don't zoom in too far
    const center = bounds.getCenter();
    for (const degrees of [0, 90, 180, 270]) {
        bounds.extend(google.maps.geometry.spherical.computeOffset(center, 150, degrees));
    }

    // Leave room for the panels. On narrow screens the pins aren't on top of the
    // map (this matches the "max-width" in styles.css).
    const isNarrow = window.matchMedia("(max-width: 880px)").matches;
    map.fitBounds(bounds, { top: 120, bottom: 40, left: 20, right: isNarrow ? 20 : 370 });
}

function clearHighlight() {
    for (const line of highlightLines) {
        line.setMap(null);  // take it off the map
    }
    highlightLines = [];
}
