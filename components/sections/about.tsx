"use client"

import Image from "next/image"
import { motion } from "framer-motion"
import { Activity, ShieldCheck, Headphones, Tag } from "lucide-react"

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
}

export function About() {
  const values = [
    {
      icon: Activity,
      title: "Proactive Management",
      description:
        "Continuous monitoring and regular updates help us identify and address issues before they disrupt your operations.",
    },
    {
      icon: ShieldCheck,
      title: "Security First",
      description:
        "Layered security and reliable backups help protect your business and client data from cyber threats, human error, and hardware failure.",
    },
    {
      icon: Headphones,
      title: "Dedicated Support",
      description:
        "You work directly with an experienced IT professional who knows your systems, your staff, and your business.",
    },
    {
      icon: Tag,
      title: "Transparent Pricing",
      description:
        "Straightforward per-user monthly plans make your IT costs easy to understand and simple to budget.",
    },
  ]

  return (
    <section className="py-24 bg-card/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2
            variants={fadeUp}
            className="text-3xl sm:text-4xl font-bold mb-4"
          >
            Your Trusted <span className="text-primary">Technology Partner</span>
          </motion.h2>
          <motion.p
            variants={fadeUp}
            className="max-w-3xl mx-auto text-muted-foreground text-lg"
          >
            We manage, secure, and support the technology your business depends on, with
            clear communication, predictable pricing, and a focus on long-term results.
          </motion.p>
        </motion.div>

        {/* About the Founder */}
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          variants={staggerContainer}
          className="mb-20 grid lg:grid-cols-5 gap-12 items-center"
        >
          <motion.div variants={fadeUp} className="lg:col-span-2">
            <div className="relative aspect-square max-w-md mx-auto overflow-hidden rounded-2xl border border-border">
              <Image
                src="/founder.jpg"
                alt="Portrait of the founder of LongWave Technologies"
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="lg:col-span-3">
            <h3 className="text-2xl sm:text-3xl font-bold mb-6 text-balance">
              About the <span className="text-primary">Founder</span>
            </h3>
            <div className="space-y-4 text-muted-foreground text-lg leading-relaxed text-pretty">
              <p>
                I bring more than a decade of hands-on experience designing, implementing,
                and managing business technology, from small offices to enterprise-level
                environments. I have also led the development of an internal IT department
                from the ground up.
              </p>
              <p>
                At LongWave, my goal is to give every client reliable systems, strong
                security, and clear guidance, so they can focus on running their business
                with confidence in their technology.
              </p>
            </div>
          </motion.div>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          variants={staggerContainer}
          className="grid md:grid-cols-2 lg:grid-cols-4 gap-8"
        >
          {values.map((value) => (
            <motion.div
              key={value.title}
              variants={fadeUp}
              className="group p-6 rounded-xl bg-card border border-border hover:border-primary/50 transition-all duration-300"
            >
              <div className="mb-4 inline-flex p-3 rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-300">
                <value.icon className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{value.title}</h3>
              <p className="text-muted-foreground">{value.description}</p>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          variants={staggerContainer}
          className="mt-20 grid md:grid-cols-3 gap-8 text-center"
        >
          <motion.div variants={fadeUp} className="p-6">
            <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">10+</p>
            <p className="text-muted-foreground">Years of Hands-On IT Experience</p>
          </motion.div>
          <motion.div variants={fadeUp} className="p-6">
            <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">From $75</p>
            <p className="text-muted-foreground">Per User, Per Month</p>
          </motion.div>
          <motion.div variants={fadeUp} className="p-6">
            <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">Local</p>
            <p className="text-muted-foreground">To the Wilmington, NC Area</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
