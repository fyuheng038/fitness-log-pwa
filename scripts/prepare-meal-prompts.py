"""Regenerate the checked-in TinyCLIP prompts from the pinned model tokenizer."""

import json
from pathlib import Path
from tokenizers import Tokenizer


PROMPTS = {
    "chicken-rice": [
        "a plate of steamed white rice served with whole cooked chicken drumsticks",
        "an Asian rice dish with soy braised chicken legs and vegetables",
        "a meal of roasted chicken leg and rice on one plate",
    ],
    "rice": ["a bowl of plain cooked white rice with no toppings"],
    "chicken": ["pieces of cooked skinless chicken breast meat"],
    "drumstick": ["cooked bone-in chicken drumsticks without rice"],
    "egg": ["a peeled hard-boiled egg cut in half"],
    "oats": ["a bowl of dry rolled oats"],
    "milk": ["a glass of white milk"],
    "broccoli": ["an isolated serving of green broccoli florets"],
    "banana": ["a yellow whole banana"],
    "salmon": ["a cooked pink salmon fillet"],
    "tofu": ["white cubes of plain firm tofu"],
    "potato": ["roasted sweet potato with orange flesh"],
    "yogurt": ["plain white Greek yogurt in a bowl"],
    "whey": ["a scoop of powdered whey protein"],
    "other": [
        "a close-up of a printed nutrition facts label on a package",
        "an indoor office or everyday objects without food",
        "a person, animal, landscape, or outdoor scene",
        "a different meal such as noodles, pizza, or soup",
    ],
}

root = Path(__file__).resolve().parent.parent
tokenizer = Tokenizer.from_file(str(root / ".photo-assets" / "tokenizer.json"))
tokenizer.enable_padding(length=32, pad_id=49407, pad_token="<|endoftext|>")
rows = [
    {"id": key, "ids": encoded.ids, "mask": encoded.attention_mask}
    for key, prompts in PROMPTS.items()
    for encoded in tokenizer.encode_batch(prompts)
]
(root / "src" / "mealPhotoPrompts.json").write_text(
    "[\n" + ",\n".join(json.dumps(row, separators=(",", ":")) for row in rows) + "\n]\n",
    encoding="utf-8",
)
